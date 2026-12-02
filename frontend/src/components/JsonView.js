const TOKEN = /("(?:\\.|[^\\"])*"\s*:?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;

function tokenClass(token) {
  if (token.startsWith('"')) return token.endsWith(':') ? 'json-key' : 'json-string';
  if (token === 'true' || token === 'false') return 'json-boolean';
  if (token === 'null') return 'json-null';
  return 'json-number';
}

/** JSON with syntax highlighting, without using innerHTML. */
export default function JsonView({ data }) {
  const parts = (JSON.stringify(data, null, 2) ?? 'undefined').split(TOKEN);
  return (
    <pre className="json-view">
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <span key={i} className={tokenClass(part)}>
            {part}
          </span>
        ) : (
          part
        )
      )}
    </pre>
  );
}
