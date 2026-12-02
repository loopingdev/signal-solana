import React from "react";

export function SignalMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="60" height="60" rx="14" fill="#0B0E14" stroke="#232732" strokeWidth="3" />
      <rect x="14" y="34" width="7" height="16" rx="2" fill="#52525B" />
      <rect x="24" y="26" width="7" height="24" rx="2" fill="#A1A1AA" />
      <rect x="34" y="18" width="7" height="32" rx="2" fill="#F4F4F5" />
      <rect x="44" y="12" width="7" height="38" rx="2" fill="#10B981" />
      <circle cx="47.5" cy="12" r="3" fill="#34D399" />
    </svg>
  );
}

export function SolanaIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M5.4 15.8c.2-.2.5-.3.8-.3h13.5c.5 0 .8.6.4 1l-2.3 2.3c-.2.2-.5.3-.8.3H3.5c-.5 0-.8-.6-.4-1l2.3-2.3Z"
        fill="currentColor"
      />
      <path
        d="M5.4 5.2c.2-.2.5-.3.8-.3h13.5c.5 0 .8.6.4 1l-2.3 2.3c-.2.2-.5.3-.8.3H3.5c-.5 0-.8-.6-.4-1l2.3-2.3Z"
        fill="currentColor"
      />
      <path
        d="M17.8 10.5c-.2-.2-.5-.3-.8-.3H3.5c-.5 0-.8.6-.4 1l2.3 2.3c.2.2.5.3.8.3h13.5c.5 0 .8-.6.4-1l-2.3-2.3Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function PhantomIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12.2 3C7.2 3 3.2 7.2 3.2 12.4c0 3.7 2.2 6.8 5.2 6.8 1.5 0 2.7-.8 3.6-1.8.8 1 2 1.8 3.4 1.8 2.9 0 5.4-3.1 5.4-6.8C20.8 7.2 17 3 12.2 3Z"
        fill="currentColor"
      />
      <circle cx="9.8" cy="11.2" r="1.35" fill="#090A0D" />
      <circle cx="14.6" cy="11.2" r="1.35" fill="#090A0D" />
    </svg>
  );
}

export function SolflareIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 2.5L14.8 9.2L21.5 12L14.8 14.8L12 21.5L9.2 14.8L2.5 12L9.2 9.2L12 2.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function XIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
    </svg>
  );
}

export function TelegramIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M21.944 4.426a1.48 1.48 0 0 0-1.608-.236L2.88 11.425a1.42 1.42 0 0 0 .105 2.662l4.41 1.45 1.71 5.366a1.15 1.15 0 0 0 1.912.463l2.494-2.54 4.53 3.314a1.45 1.45 0 0 0 2.28-.872l2.99-15.27a1.48 1.48 0 0 0-1.367-1.572ZM9.46 14.95l-.49 3.63-1.08-3.39 9.57-6.11-8 5.87Z" />
    </svg>
  );
}

export function DiscordIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M19.27 5.33A17.8 17.8 0 0 0 14.88 4c-.19.34-.4.79-.55 1.15a16.5 16.5 0 0 0-4.66 0C9.52 4.79 9.31 4.34 9.12 4a17.7 17.7 0 0 0-4.39 1.33C1.96 9.48 1.2 13.53 1.58 17.52a17.9 17.9 0 0 0 5.39 2.71c.43-.59.82-1.22 1.15-1.88-.63-.24-1.24-.53-1.81-.87.15-.11.3-.23.44-.35 3.49 1.61 7.28 1.61 10.73 0 .15.12.3.24.44.35-.57.34-1.18.63-1.81.87.33.66.72 1.29 1.15 1.88a17.8 17.8 0 0 0 5.39-2.71c.44-4.63-.75-8.65-3.35-12.19ZM8.68 14.81c-1.04 0-1.89-.95-1.89-2.12s.83-2.13 1.89-2.13c1.06 0 1.91.96 1.89 2.13 0 1.17-.83 2.12-1.89 2.12Zm6.64 0c-1.04 0-1.89-.95-1.89-2.12s.83-2.13 1.89-2.13c1.06 0 1.91.96 1.89 2.13 0 1.17-.83 2.12-1.89 2.12Z" />
    </svg>
  );
}

export function CoinGeckoIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <img
      src="/icons/coingecko.png"
      alt=""
      aria-hidden="true"
      className={`${className} rounded-full object-contain`}
    />
  );
}

export function GeckoTerminalIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <img
      src="/icons/geckoterminal.png"
      alt=""
      aria-hidden="true"
      className={`${className} rounded-xs object-contain`}
    />
  );
}

export function SolscanIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <img
      src="/icons/solscan.png"
      alt=""
      aria-hidden="true"
      className={`${className} rounded-full object-contain`}
    />
  );
}
