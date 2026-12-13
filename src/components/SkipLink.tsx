export const MAIN_CONTENT_ID = "main-content";

const SkipLink = () => (
  <a
    href={`#${MAIN_CONTENT_ID}`}
    className="fixed left-4 top-4 z-[100] -translate-y-24 rounded-md bg-primary px-4 py-2 font-medium text-primary-content shadow-lg transition-transform focus:translate-y-0 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 motion-reduce:transition-none"
    onClick={(event) => {
      const main = document.getElementById(MAIN_CONTENT_ID);
      if (!main) return;
      event.preventDefault();
      main.focus();
    }}
  >
    Hoppa till huvudinnehåll
  </a>
);

export default SkipLink;
