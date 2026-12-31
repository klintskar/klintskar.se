"use client";

import { MouseEvent, ReactNode, useState } from "react";
import { reveal } from "@/lib/hidden-contact";

const focus = (element: HTMLElement | null) => element?.focus();

/** A button that turns into an email or SMS link when a person presses it. The address is not in the page before that. */
export default function HiddenContact({
  code,
  scheme = "mailto",
  open = false,
  className,
  children,
}: {
  code: string;
  scheme?: "mailto" | "sms";
  /** Also start the mail app at once. */
  open?: boolean;
  className: string;
  children: ReactNode;
}) {
  const [address, setAddress] = useState("");

  function show(event: MouseEvent) {
    if (!event.isTrusted) return; // pressed by a script
    const found = reveal(code);
    setAddress(found);
    if (open) window.location.href = `${scheme}:${found}`;
  }

  if (!address) return <button type="button" onClick={show} className={className}>{children}</button>;
  return <a ref={focus} href={`${scheme}:${address}`} className={className}>{address}</a>;
}
