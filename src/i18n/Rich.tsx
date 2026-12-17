// Renders a translated message that marks words with simple tags (<b>…</b>, <kbd>…</kbd>, <br/>), so a sentence keeps its
// word order in every language while parts of it are still styled or interactive.
import { Fragment, type ReactNode } from 'react';

export type RichTags = Record<string, (content: string) => ReactNode>;

const TOKEN = /<([a-zA-Z][\w-]*)>([\s\S]*?)<\/\1>|<br\s*\/?>/g;

function richNodes(message: string, tags: RichTags = {}): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  let index = 0;
  for (const match of message.matchAll(TOKEN)) {
    const start = match.index ?? 0;
    if (start > last) nodes.push(message.slice(last, start));
    if (match[1] === undefined) {
      nodes.push(<br key={`br-${index}`} />);
    } else {
      const render = tags[match[1]];
      nodes.push(<Fragment key={`${match[1]}-${index}`}>{render ? render(match[2]) : match[2]}</Fragment>);
    }
    last = start + match[0].length;
    index += 1;
  }
  if (last < message.length) nodes.push(message.slice(last));
  return nodes;
}

export function Rich({ text, tags }: { text: string; tags?: RichTags }) {
  return <>{richNodes(text, tags)}</>;
}
