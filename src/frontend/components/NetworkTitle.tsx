export function NetworkTitle({
  title,
  networkType = "5G",
}: {
  title: string;
  networkType?: string;
}) {
  const parts = title.split(/\b(4G|5G)\b/gi);
  const hasNetworkInTitle = parts.some((p) => /^(4G|5G)$/i.test(p));

  return (
    <>
      {parts.map((part, idx) =>
        /^(4G|5G)$/i.test(part) ? (
          <span
            key={idx}
            className="font-extrabold text-[#0142FC] drop-shadow-[0_2px_8px_rgba(1,66,252,0.45)]"
          >
            {part.toUpperCase()}
          </span>
        ) : (
          <span key={idx}>{part}</span>
        )
      )}
      {!hasNetworkInTitle && networkType && (
        <>
          {" "}
          <span className="font-extrabold text-[#0142FC] drop-shadow-[0_2px_8px_rgba(1,66,252,0.45)]">
            {networkType}
          </span>
        </>
      )}
    </>
  );
}
