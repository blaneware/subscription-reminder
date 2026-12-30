import { withBase } from "../lib/paths";

export function XHandle() {
  return (
    <a
      className="x-handle"
      href="https://x.com/MrSubscriptions"
      target="_blank"
      rel="noopener"
    >
      <picture>
        <source
          type="image/webp"
          srcSet={`${withBase("/mrsubscriptions.webp")} 1x, ${withBase("/mrsubscriptions-2x.webp")} 2x`}
        />
        <img
          className="avatar"
          src={withBase("/mrsubscriptions.jpg")}
          srcSet={`${withBase("/mrsubscriptions-2x.jpg")} 2x`}
          alt=""
          width="32"
          height="32"
        />
      </picture>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
        <path
          fill="currentColor"
          d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.727-8.835L1.254 2.25H8.08l4.253 5.622L18.244 2.25zm-1.161 17.52h1.833L7.084 4.126H5.117z"
        />
      </svg>
      <span>@MrSubscriptions</span>
    </a>
  );
}
