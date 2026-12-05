//! A single JOIN on a fresh, authenticated IRC connection. The ordinary chat
//! socket can already have membership echoes in flight for the same room.

use crate::services::{irc_service::take_join_slot, irc_transport, member_link::is_valid_login};
use std::time::Duration;

const CAPABILITIES: [&str; 3] = [
    "twitch.tv/tags",
    "twitch.tv/commands",
    "twitch.tv/membership",
];

#[derive(Debug, PartialEq, Eq)]
enum Action {
    Wait,
    Login,
    Join,
    Admitted,
    Stop,
}

enum Phase {
    Capabilities,
    Identity { welcome: bool, identified: bool },
    Membership,
}

impl Phase {
    fn receive(
        &mut self,
        line: &str,
        login: &str,
        viewer: &str,
        room: &str,
        own_prefix: &str,
    ) -> Action {
        let mut words = line.split_ascii_whitespace();
        let Some(mut prefix) = words.next() else {
            return Action::Wait;
        };
        let tags = if let Some(tags) = prefix.strip_prefix('@') {
            prefix = words.next().unwrap_or_default();
            tags
        } else {
            ""
        };
        let Some(command) = words.next() else {
            return Action::Wait;
        };
        let server = prefix == ":tmi.twitch.tv";
        if server && matches!(command, "NOTICE" | "RECONNECT" | "ERROR" | "464") {
            return Action::Stop;
        }
        match self {
            Self::Capabilities if server && command == "CAP" && words.next() == Some("*") => {
                if words.next() != Some("ACK") {
                    return Action::Stop;
                }
                let mut accepted = [false; 3];
                for word in words {
                    if let Some(index) = CAPABILITIES
                        .iter()
                        .position(|&cap| cap == word.trim_start_matches(':'))
                    {
                        accepted[index] = true;
                    }
                }
                if accepted.contains(&false) {
                    return Action::Stop;
                }
                *self = Self::Identity {
                    welcome: false,
                    identified: false,
                };
                Action::Login
            }
            Self::Identity {
                welcome,
                identified,
            } if server => {
                match command {
                    "001"
                        if words
                            .next()
                            .is_some_and(|nick| nick.eq_ignore_ascii_case(login)) =>
                    {
                        *welcome = true
                    }
                    "GLOBALUSERSTATE" if words.next().is_none() => {
                        let mut ids = tags.split(';').filter_map(|t| t.strip_prefix("user-id="));
                        if ids.next() != Some(viewer) || ids.next().is_some() {
                            return Action::Stop;
                        }
                        *identified = true;
                    }
                    "001" | "GLOBALUSERSTATE" => return Action::Stop,
                    _ => return Action::Wait,
                }
                if *welcome && *identified {
                    *self = Self::Membership;
                    return Action::Join;
                }
                Action::Wait
            }
            Self::Membership if command == "JOIN" && prefix.eq_ignore_ascii_case(own_prefix) => {
                let channel = words.next().unwrap_or_default();
                let channel = channel.strip_prefix(':').unwrap_or(channel);
                if channel.strip_prefix('#') == Some(room) && words.next().is_none() {
                    return Action::Admitted;
                }
                Action::Wait
            }
            _ => Action::Wait,
        }
    }
}

pub(super) async fn admitted(room: &str, login: &str, viewer: &str, token: &str) -> bool {
    if !is_valid_login(room)
        || !is_valid_login(login)
        || viewer.is_empty()
        || !viewer.bytes().all(|b| b.is_ascii_digit())
        || token.is_empty()
        || !token.bytes().all(|b| b.is_ascii_graphic())
    {
        return false;
    }
    let probe = async {
        let (mut reader, mut writer) = irc_transport::connect_ban_probe().await.ok()?;
        let own_prefix = format!(":{login}!{login}@{login}.tmi.twitch.tv");
        let mut phase = Phase::Capabilities;
        writer
            .send_line("CAP REQ :twitch.tv/tags twitch.tv/commands twitch.tv/membership\r\n")
            .await
            .ok()?;
        let mut line = String::new();
        loop {
            line.clear();
            if reader.read_line(&mut line).await.ok()? == 0 {
                return None;
            }
            match phase.receive(&line, login, viewer, room, &own_prefix) {
                Action::Wait => {}
                Action::Login => {
                    writer
                        .send_line(&format!("PASS oauth:{token}\r\n"))
                        .await
                        .ok()?;
                    writer.send_line(&format!("NICK {login}\r\n")).await.ok()?;
                }
                Action::Join => {
                    take_join_slot().await;
                    writer.send_line(&format!("JOIN #{room}\r\n")).await.ok()?;
                }
                Action::Admitted => return Some(()),
                Action::Stop => return None,
            }
        }
    };
    matches!(
        tokio::time::timeout(Duration::from_secs(10), probe).await,
        Ok(Some(()))
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    const CAPS: &str =
        ":tmi.twitch.tv CAP * ACK :twitch.tv/membership twitch.tv/tags twitch.tv/commands";
    const WELCOME: &str = ":tmi.twitch.tv 001 viewer :Welcome, GLHF!";
    const IDENTITY: &str = "@color=;user-id=42 :tmi.twitch.tv GLOBALUSERSTATE";
    const ECHO: &str = ":viewer!viewer@viewer.tmi.twitch.tv JOIN #room";

    fn read(phase: &mut Phase, line: &str) -> Action {
        phase.receive(
            line,
            "viewer",
            "42",
            "room",
            ":viewer!viewer@viewer.tmi.twitch.tv",
        )
    }

    #[test]
    fn joins_once_after_capabilities_welcome_and_the_exact_account_id() {
        for (first, second) in [(WELCOME, IDENTITY), (IDENTITY, WELCOME)] {
            let mut phase = Phase::Capabilities;
            assert_eq!(read(&mut phase, ECHO), Action::Wait);
            assert_eq!(read(&mut phase, CAPS), Action::Login);
            assert_eq!(read(&mut phase, first), Action::Wait);
            assert_eq!(read(&mut phase, ECHO), Action::Wait);
            assert_eq!(read(&mut phase, second), Action::Join);
            assert_eq!(read(&mut phase, second), Action::Wait);
            for line in [
                ":other!other@other.tmi.twitch.tv JOIN #room",
                ":tmi.twitch.tv ROOMSTATE #room",
                ":tmi.twitch.tv USERSTATE #room",
                ":viewer!viewer@viewer.tmi.twitch.tv JOIN #elsewhere",
                ":other!other@other.tmi.twitch.tv PRIVMSG #room :viewer JOIN #room",
                ":viewer!viewer@viewer.tmi.twitch.tv JOIN #room extra",
            ] {
                assert_eq!(read(&mut phase, line), Action::Wait);
            }
            assert_eq!(read(&mut phase, ECHO), Action::Admitted);
        }
    }

    #[test]
    fn fails_closed_on_a_missing_capability_wrong_identity_or_refusal() {
        assert_eq!(
            read(
                &mut Phase::Capabilities,
                ":tmi.twitch.tv CAP * ACK :twitch.tv/tags"
            ),
            Action::Stop
        );
        for line in [
            ":tmi.twitch.tv 001 other :Welcome",
            "@user-id=24 :tmi.twitch.tv GLOBALUSERSTATE",
            "@user-id=42;user-id=24 :tmi.twitch.tv GLOBALUSERSTATE",
            ":tmi.twitch.tv GLOBALUSERSTATE",
        ] {
            let mut phase = Phase::Capabilities;
            assert_eq!(read(&mut phase, CAPS), Action::Login);
            assert_eq!(read(&mut phase, line), Action::Stop);
        }
        assert_eq!(
            read(
                &mut Phase::Membership,
                "@msg-id=msg_banned :tmi.twitch.tv NOTICE #room :Banned"
            ),
            Action::Stop
        );
    }
}
