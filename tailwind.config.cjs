module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        inkleAccent: "#0ea5e9",   // blue used before
        figmaBorderPink: "#ff66b2",
        figmaBorderBlue: "#3b82f6",
        mutedText: "#6b7280"
      },
      boxShadow: {
        'card': '0 6px 20px rgba(2,6,23,0.06)'
      }
    }
  },
  plugins: []
}
