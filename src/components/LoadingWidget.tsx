import { useState, useEffect, type JSX } from 'react';
import { IS_MOBILE } from '../utils/platform';
import PenroseMarch from './PenroseMarch';
import { Tooltip } from './ui/Tooltip';
import { useT } from '../i18n';

// 7TV emote ids, each resolved from the 7TV API by popularity and fetched once to
// confirm it actually returns image bytes. A guessed id renders as a broken image
// in the middle of the loading screen, so if you add one here, verify it the same
// way rather than copying an id from memory.
const EMOTE_URLS: Record<string, string> = {
  'Bedge': 'https://cdn.7tv.app/emote/01KYSFWRHRGDFWG9G4FRPQG7PP/1x.webp',
  'PauseChamp': 'https://cdn.7tv.app/emote/01KWTA6Y7ZWA8R0YV2PPSP8KHC/1x.webp',
  'Prayge': 'https://cdn.7tv.app/emote/01KYJZKBWX26V6ZN5TWXSDXMQA/1x.webp',
  'COPIUM': 'https://cdn.7tv.app/emote/01KZ9NMHCHSS9VC7T0BNEFZG4W/1x.webp',
  'monkaS': 'https://cdn.7tv.app/emote/01KXJ96QKM2CN3F1VBB78AZPXK/1x.webp',
  'Sadge': 'https://cdn.7tv.app/emote/01KZ75T5XV0ZAQBNEK65Y8CMMF/1x.webp',
  'Deadge': 'https://cdn.7tv.app/emote/01KXGJ965XGE4GMV0YBDQC06A9/1x.webp',
  'peepoLeave': 'https://cdn.7tv.app/emote/01KXKDF37AG61TWPAZSSF6GHQY/1x.webp',
  'Aware': 'https://cdn.7tv.app/emote/01KY8KAB9R1GT2WF4MD5XEGBM3/1x.webp',
  'Clueless': 'https://cdn.7tv.app/emote/01KYTW5QR9RDPCWFYYZZQTG0ST/1x.webp',
  'Susge': 'https://cdn.7tv.app/emote/01KYD9RX2EG3741D0PTDJPK37K/1x.webp',
  'Erm': 'https://cdn.7tv.app/emote/01KZJ8GBZKGMBBP2FX52DWF9B1/1x.webp',
  'Hmm': 'https://cdn.7tv.app/emote/01KZMSZYMDK1X58E21DVMM9W37/1x.webp',
  'ThisIsFine': 'https://cdn.7tv.app/emote/01KYRB7C8WAC16XGGT8VF7MD2W/1x.webp',
  'NOOO': 'https://cdn.7tv.app/emote/01KYZBRWX4CPTR71YAGDEAX5T6/1x.webp',
  'catJAM': 'https://cdn.7tv.app/emote/01KZ2HZNS3024QY4WPPZXXGPAM/1x.webp',
  'vibePls': 'https://cdn.7tv.app/emote/01JT99E4YYE6GGV9V8GA9J8474/1x.webp',
  'Plink': 'https://cdn.7tv.app/emote/01KYFBMFJ3R56GYPNE3K3GE86G/1x.webp',
  'docSpin': 'https://cdn.7tv.app/emote/01EZPMWPER00077NX500A43YF8/1x.webp',
  'peepoHappy': 'https://cdn.7tv.app/emote/01KTR4A3Z08TPFNFA5CRVM9319/1x.webp',
  'Chatting': 'https://cdn.7tv.app/emote/01KZ7P94K3F7BBCZCZAE6BY8KX/1x.webp',
  'SNIFFA': 'https://cdn.7tv.app/emote/01KZ6VN4GMVFCKMCS7PPAMW2KX/1x.webp',
  'KEKW': 'https://cdn.7tv.app/emote/01KXHCAWV9XYKY15HP9RSDNC2V/1x.webp',
  'PepeLaugh': 'https://cdn.7tv.app/emote/01KCYPEMZ8MNNS6Q12PJHY4149/1x.webp',
  'GIGACHAD': 'https://cdn.7tv.app/emote/01KYE940CV1QMK2KVMZHRJAZ8W/1x.webp',
  'RIPBOZO': 'https://cdn.7tv.app/emote/01KYQ6K6CMW6RZG0WH1VFDV2EE/1x.webp',
  'WAYTOODANK': 'https://cdn.7tv.app/emote/01KQZMQM5AQK6PG7DFBAGF5V15/1x.webp',
  'Okayeg': 'https://cdn.7tv.app/emote/01KQW1GM9RZ9T2VVNGPP62KQ0D/1x.webp',
};

interface FunnyMessage {
  key: string;
  /** The 7TV emote drawn in place of the message's { $emote } slot. */
  emote?: string;
  /** Phones have no Ctrl key, so the command palette tips are desktop-only. */
  desktopOnly?: boolean;
}

const FUNNY_MESSAGES: FunnyMessage[] = [
  { key: 'loading-widget-twitch-yours' },
  { key: 'loading-widget-nine-cubes' },
  { key: 'loading-widget-bending-penrose' },
  { key: 'loading-widget-triangle-impossible' },
  { key: 'loading-widget-counting-cubes' },
  { key: 'loading-widget-assembling' },
  { key: 'loading-widget-your-client' },
  { key: 'loading-widget-emote-providers' },
  { key: 'loading-widget-emote-trio' },
  { key: 'loading-widget-paints-badges' },
  { key: 'loading-widget-one-window' },
  { key: 'loading-widget-tuned' },
  { key: 'loading-widget-built-by' },
  { key: 'loading-widget-second-monitor' },

  { key: 'loading-widget-streamer-live' },
  { key: 'loading-widget-clip-this' },
  { key: 'loading-widget-raid' },
  { key: 'loading-widget-chat-typing' },
  { key: 'loading-widget-first-sub' },
  { key: 'loading-widget-hype-train' },
  { key: 'loading-widget-first-message' },
  { key: 'loading-widget-vod-remember' },
  { key: 'loading-widget-clip-ship' },
  { key: 'loading-widget-live-best' },
  { key: 'loading-widget-second-screen' },
  { key: 'loading-widget-lurkers' },
  { key: 'loading-widget-lurker-counts' },
  { key: 'loading-widget-follow-new' },
  { key: 'loading-widget-four-people' },
  { key: 'loading-widget-never-planned' },
  { key: 'loading-widget-nine-hours' },
  { key: 'loading-widget-subathon' },
  { key: 'loading-widget-clip-ask' },
  { key: 'loading-widget-mods' },
  { key: 'loading-widget-emote-spam' },
  { key: 'loading-widget-quiet-nights' },

  { key: 'loading-widget-bedge', emote: 'Bedge' },
  { key: 'loading-widget-pausechamp', emote: 'PauseChamp' },
  { key: 'loading-widget-prayge', emote: 'Prayge' },
  { key: 'loading-widget-copium', emote: 'COPIUM' },
  { key: 'loading-widget-monkas', emote: 'monkaS' },
  { key: 'loading-widget-sadge', emote: 'Sadge' },
  { key: 'loading-widget-deadge', emote: 'Deadge' },
  { key: 'loading-widget-peepoleave', emote: 'peepoLeave' },
  { key: 'loading-widget-aware', emote: 'Aware' },
  { key: 'loading-widget-clueless', emote: 'Clueless' },
  { key: 'loading-widget-susge', emote: 'Susge' },
  { key: 'loading-widget-erm', emote: 'Erm' },
  { key: 'loading-widget-hmm', emote: 'Hmm' },
  { key: 'loading-widget-thisisfine', emote: 'ThisIsFine' },
  { key: 'loading-widget-nooo', emote: 'NOOO' },
  { key: 'loading-widget-catjam', emote: 'catJAM' },
  { key: 'loading-widget-vibepls', emote: 'vibePls' },
  { key: 'loading-widget-plink', emote: 'Plink' },
  { key: 'loading-widget-docspin', emote: 'docSpin' },
  { key: 'loading-widget-peepohappy', emote: 'peepoHappy' },
  { key: 'loading-widget-chatting', emote: 'Chatting' },
  { key: 'loading-widget-sniffa', emote: 'SNIFFA' },
  { key: 'loading-widget-kekw', emote: 'KEKW' },
  { key: 'loading-widget-pepelaugh', emote: 'PepeLaugh' },
  { key: 'loading-widget-gigachad', emote: 'GIGACHAD' },
  { key: 'loading-widget-ripbozo', emote: 'RIPBOZO' },
  { key: 'loading-widget-waytoodank', emote: 'WAYTOODANK' },
  { key: 'loading-widget-okayeg', emote: 'Okayeg' },

  { key: 'loading-widget-palette-try', desktopOnly: true },
  { key: 'loading-widget-palette-away', desktopOnly: true },
  { key: 'loading-widget-palette-search', desktopOnly: true },
  { key: 'loading-widget-palette-thanks', desktopOnly: true },
  { key: 'loading-widget-palette-lost', desktopOnly: true },

  { key: 'loading-widget-dns' },
  { key: 'loading-widget-router' },
  { key: 'loading-widget-keyframe' },
  { key: 'loading-widget-live-edge' },
  { key: 'loading-widget-handshake' },
  { key: 'loading-widget-resolving-emotes' },
  { key: 'loading-widget-websocket' },
  { key: 'loading-widget-rate-limit' },
  { key: 'loading-widget-manifest' },
  { key: 'loading-widget-segments' },
  { key: 'loading-widget-measure-twice' },
  { key: 'loading-widget-statistically' },
  { key: 'loading-widget-nearly-ready' },
  { key: 'loading-widget-yelling-packets' },
  { key: 'loading-widget-off-on' },
  { key: 'loading-widget-pixels' },
];

const MESSAGES = IS_MOBILE ? FUNNY_MESSAGES.filter((m) => !m.desktopOnly) : FUNNY_MESSAGES;

interface LoadingWidgetProps {
  message?: string;
  useFunnyMessages?: boolean;
  fullScreen?: boolean;
  /** Mark width in CSS px. Default 100 (desktop). */
  size?: number;
}

const LoadingWidget = ({ message, useFunnyMessages = false, fullScreen = true, size }: LoadingWidgetProps) => {
  const t = useT();
  const [currentMessageIndex, setCurrentMessageIndex] = useState(() =>
    Math.floor(Math.random() * MESSAGES.length)
  );

  useEffect(() => {
    if (!useFunnyMessages) return;

    const interval = setInterval(() => {
      setCurrentMessageIndex((prev) => {
        let newIndex;
        do {
          newIndex = Math.floor(Math.random() * MESSAGES.length);
        } while (newIndex === prev && MESSAGES.length > 1);
        return newIndex;
      });
    }, 10000);

    return () => clearInterval(interval);
  }, [useFunnyMessages]);

  const funny = MESSAGES[currentMessageIndex];
  const displayMessage = useFunnyMessages
    ? t(funny.key, funny.emote ? { emote: `{${funny.emote}}` } : undefined)
    : message || t('loading-widget-loading-stream');

  const renderMessage = (msg: string) => {
    const parts: (string | JSX.Element)[] = [];
    let lastIndex = 0;
    const emoteRegex = /\{(\w+)\}/g;
    let match;

    while ((match = emoteRegex.exec(msg)) !== null) {
      if (match.index > lastIndex) {
        parts.push(msg.substring(lastIndex, match.index));
      }

      const emoteName = match[1];
      const emoteUrl = EMOTE_URLS[emoteName];

      if (emoteUrl) {
        parts.push(
          <Tooltip key={`${emoteName}-${match.index}`} content={emoteName} side="top">
            <img
              src={emoteUrl}
              alt={emoteName}
              className="inline-block w-6 h-6 mx-0.5 align-middle"
            />
          </Tooltip>
        );
      } else {
        parts.push(emoteName);
      }

      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < msg.length) {
      parts.push(msg.substring(lastIndex));
    }

    return parts.length > 0 ? parts : msg;
  };

  return (
    <div className={`flex items-center justify-center ${fullScreen ? 'absolute inset-0 bg-black/70 backdrop-blur-sm' : 'h-full w-full'}`}>
      <div className="flex flex-col items-center gap-6">
        <PenroseMarch size={size} />

        <p className="text-textSecondary text-sm font-medium flex items-center">
          {useFunnyMessages ? renderMessage(displayMessage) : displayMessage}
        </p>
      </div>
    </div>
  );
};

export default LoadingWidget;
