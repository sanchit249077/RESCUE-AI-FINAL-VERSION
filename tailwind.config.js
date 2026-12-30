const colors = Object.fromEntries(
  [
    "border",
    "ring",
    "background",
    "foreground",
    "card",
    "primary",
    "primary-foreground",
    "muted",
    "muted-foreground",
    "destructive",
    "input",
    "accent",
  ].map((name) => [name, "hsl(var(--" + name + ") / <alpha-value>)"]),
);
export default {
  content: ["./*.jsx", "./index.html"],
  theme: { extend: { colors, fontFamily: { body: ["var(--font-body)"] } } },
};
