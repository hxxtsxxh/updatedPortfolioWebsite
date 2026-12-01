import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTs,
  { ignores: [".next/**", "out/**", "node_modules/**", "next-env.d.ts", "scripts/**", "public/workers/**"] },
  {
    // The engine mutates Three.js objects and uniforms inside the frame loop by design.
    files: ["components/exposure/**/*.tsx"],
    rules: { "react-hooks/immutability": "off", "react-hooks/refs": "off" },
  },
];

export default config;
