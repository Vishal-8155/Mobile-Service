export function NetworkTitle({
  title,
  networkType = "5G",
}: {
  title: string;
  networkType?: string;
}) {
  const parts = title.split(/\b(4G|5G)\b/gi);
  const hasNetworkInTitle = parts.some((p) => /^(4G|5G)$/i.test(p));

  function getNetworkClass(net: string) {
    return net.toUpperCase() === "4G"
      ? "font-extrabold text-rose-600 drop-shadow-[0_2px_8px_rgba(225,29,72,0.42)]"
      : "font-extrabold text-[#0142FC] drop-shadow-[0_2px_8px_rgba(1,66,252,0.45)]";
  }

  return (
    <>
      {parts.map((part, idx) =>
        /^(4G|5G)$/i.test(part) ? (
          <span key={idx} className={getNetworkClass(part)}>
            {part.toUpperCase()}
          </span>
        ) : (
          <span key={idx}>{part}</span>
        )
      )}
      {!hasNetworkInTitle && networkType && (
        <>
          {" "}
          <span className={getNetworkClass(networkType)}>
            {networkType.toUpperCase()}
          </span>
        </>
      )}
    </>
  );
}
