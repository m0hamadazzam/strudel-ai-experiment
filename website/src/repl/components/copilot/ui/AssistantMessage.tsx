import { isStaticToolUIPart } from 'ai';
import type { ReactNode } from 'react';
import { endsTurn, type AgentMessage } from '../agent/turn';
import ToolActivity from './ToolActivity';

const Text = ({ children }: { children: ReactNode }) => <div className="whitespace-pre-wrap">{children}</div>;

export default function AssistantMessage({ message, children }: { message: AgentMessage; children?: ReactNode }) {
  return (
    <div className="space-y-1.5 text-sm">
      {message.parts.map((part, i) => {
        if (part.type === 'text') return part.text.trim() ? <Text key={i}>{part.text}</Text> : null;
        if (!isStaticToolUIPart(part)) return null;
        const input = part.input as { final_reply?: string } | undefined;
        const finalReply = part.state === 'output-available' && endsTurn(part.type.slice(5), input, part.output);
        return (
          <div key={part.toolCallId} className="space-y-1.5">
            <ToolActivity part={part} />
            {finalReply && <Text>{input?.final_reply}</Text>}
          </div>
        );
      })}
      {children}
    </div>
  );
}
