/** Consistent TRADe wordmark with Emerald Green brand accent. */
export function TradeWordmark({
  dark = false,
}: {
  dark?: boolean;
}) {
  return (
    <>
      TRAD
      <span className={dark ? "text-emerald-400" : "text-[#059669]"}>e</span>
    </>
  );
}
