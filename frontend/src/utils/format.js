export const removeUnderscore = (char) => char.replaceAll("_", " ");

export const removeUnderscoreToTitle = (char) =>
  char
    .toLowerCase()
    .split("_")
    .filter(Boolean) // Handles accidental leading, trailing, or double underscores
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
