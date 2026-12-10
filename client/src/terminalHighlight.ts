import type { Terminal } from '@xterm/xterm';

export function highlightTerminalInput(terminal: Terminal, template: string) {
  const shell = template !== 'python' && template !== 'nodejs';
  const prompt = shell ? /^(?:[^\s]+:\S*[$#]|[$#]) / : template === 'python' ? /^(?:>>>|\.\.\.) / : /^(?:>|\.\.\.) /;
  let marker: ReturnType<Terminal['registerMarker']> | undefined;
  const refresh = () => {
    marker?.dispose();
    const buffer = terminal.buffer.active;
    if (buffer.type !== 'normal') return;
    const line = buffer.getLine(buffer.baseY + buffer.cursorY);
    if (!line || line.isWrapped) return;
    const text = line.translateToString(true);
    const prefix = text.match(prompt)?.[0];
    if (!prefix) return;

    const input = text.slice(prefix.length);
    const tokens = input.matchAll(template === 'nodejs'
      ? /\/\/.*|"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|`(?:\\.|[^`\\])*`?|\b\w+\b/gu
      : /#.*|"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|\$\w+|--?[a-zA-Z][\w-]*|\b\w+\b/gu);
    // Translate string offsets to terminal columns, including wide characters.
    const columns: number[] = [];
    for (let x = 0; x < terminal.cols; x++) {
      const cell = line.getCell(x);
      if (!cell?.getWidth()) continue;
      const chars = cell.getChars() || ' ';
      for (let i = 0; i < chars.length; i++) columns.push(x);
    }
    columns.push(terminal.cols);
    marker = terminal.registerMarker();
    if (!marker) return;
    for (const { 0: token, index } of tokens) {
      let foregroundColor;
      if (/^(?:#|\/\/)/.test(token)) foregroundColor = '#a1afa5';
      else if (/^["'`]/.test(token)) foregroundColor = '#b7df8a';
      else if (/^(?:\d|true$|false$|null$|undefined$|True$|False$|None$)/.test(token)) foregroundColor = '#ffc18b';
      else if (shell ? !input.slice(0, index).trim() || /^[-$]/.test(token)
        : /^(?:async|await|break|class|const|continue|def|else|elif|for|from|function|if|import|in|lambda|let|new|pass|raise|return|throw|try|var|while|with|yield)$/.test(token)) foregroundColor = '#a9c7ff';
      if (!foregroundColor) continue;
      const start = prefix.length + index;
      terminal.registerDecoration({
        marker, x: columns[start], width: columns[start + token.length] - columns[start],
        foregroundColor, layer: 'top',
      });
    }
  };
  const subscription = terminal.onWriteParsed(refresh);
  return () => {
    subscription.dispose();
    marker?.dispose();
  };
}
