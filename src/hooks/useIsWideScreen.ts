import { useEffect, useState } from "react";

/**
 * Om skärmen är bred nog för en sidopanel bredvid huvudinnehållet.
 *
 * Behövs för att rendera <em>en</em> variant, inte två gömda med CSS. Två
 * kopior av samma formulär i DOM ger dubbla id:n — vilket kan få en etikett att
 * växla fel kryssruta — och läses dessutom upp två gånger av en skärmläsare.
 *
 * Matchar Tailwinds lg-brytpunkt. Miljöer utan matchMedia, som testmiljön,
 * behandlas som smala: dialogen fungerar överallt, sidopanelen bara ibland.
 */
export function useIsWideScreen(query = "(min-width: 1024px)"): boolean {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }

    const media = window.matchMedia(query);
    setMatches(media.matches);

    const listener = (event: MediaQueryListEvent) => setMatches(event.matches);
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, [query]);

  return matches;
}
