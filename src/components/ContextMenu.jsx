"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

export default function ContextMenu({ menu, onClose }) {
  const menuRef = useRef(null);
  const [coords, setCoords] = useState({ left: menu?.x || 0, top: menu?.y || 0 });

  // Clamp menu within viewport bounds so it never clips near screen edges
  useLayoutEffect(() => {
    if (!menu || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const pad = 10;
    const maxLeft = Math.max(pad, window.innerWidth - rect.width - pad);
    const maxTop = Math.max(pad, window.innerHeight - rect.height - pad);
    setCoords({
      left: Math.min(Math.max(pad, menu.x), maxLeft),
      top: Math.min(Math.max(pad, menu.y), maxTop),
    });
  }, [menu]);

  // Dismiss on outside click, Escape, scroll, or window resize
  useEffect(() => {
    if (!menu) return;

    const handlePointerDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        onClose();
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    const handleDismiss = () => onClose();

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleDismiss);
    window.addEventListener("scroll", handleDismiss, true);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleDismiss);
      window.removeEventListener("scroll", handleDismiss, true);
    };
  }, [menu, onClose]);

  if (!menu) return null;

  return (
    <div
      ref={menuRef}
      role="menu"
      onContextMenu={(e) => e.preventDefault()}
      style={{ left: `${coords.left}px`, top: `${coords.top}px` }}
      className="fixed z-50 min-w-[200px] overflow-hidden rounded-xl border border-slate-200 bg-white/98 p-1.5 shadow-xl shadow-slate-900/15 backdrop-blur-xs"
    >
      {menu.title && (
        <div className="truncate px-2.5 pt-1 pb-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase border-b border-slate-100 mb-1">
          {menu.title}
        </div>
      )}

      {menu.items.map((item, idx) => {
        if (item.divider) {
          return <div key={`div-${idx}`} className="my-1 border-t border-slate-100" />;
        }

        return (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onClick={() => {
              onClose();
              item.onClick?.();
            }}
            className={[
              "flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40",
              item.danger
                ? "text-red-600 hover:bg-red-50"
                : "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
            ].join(" ")}
          >
            <span>{item.label}</span>
            {item.shortcut && (
              <span className="text-[10px] font-normal text-slate-400">
                {item.shortcut}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
