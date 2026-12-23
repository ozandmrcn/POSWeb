import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#1f1a17",
        borderRadius: "128px",
      }}
    >
      <svg
        width="256"
        height="256"
        viewBox="0 0 64 64"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect width="64" height="64" rx="16" fill="#c2410c" />
        <path
          d="M18 20h28v8H18zM18 32h28v8H18zM18 44h18v8H18z"
          fill="#fff7ed"
        />
      </svg>
    </div>,
    { width: 512, height: 512 },
  );
}
