const DARK_TEXT = "#1e293b";
const WHITE = "#ffffff";
// WCAG AA for text this size.
const READABLE = 4.5;

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function luminance(rgb) {
  const [r, g, b] = rgb.map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contrastWithWhite = (rgb) => 1.05 / (luminance(rgb) + 0.05);

/**
 * White or near-black, whichever reads on a color the chapter picked. White
 * wins the middle ground, where dark text looks muddy. Below 3.2 to 1, dark
 * text is always past 4.5 to 1.
 */
export function contrastTextColor(hex) {
  return contrastWithWhite(channels(hex)) < 3.2 ? DARK_TEXT : WHITE;
}

/**
 * A filled bar in a category's color with readable text. A mid-tone color is
 * darkened just enough for white text to pass.
 */
export function filledColors(hex) {
  const color = contrastTextColor(hex);
  let rgb = channels(hex);
  while (color === WHITE && contrastWithWhite(rgb) < READABLE) rgb = rgb.map((c) => Math.floor(c * 0.98));
  return { background: `#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}`, color };
}

// Brand colors from Settings land in a <style> tag, so only a strict six-digit
// hex code is allowed through.
export function isHexColor(value) {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}
