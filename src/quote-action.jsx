import React from "react";
import {Button} from "@mui/material";
import {inquiryFor} from "./site-config.js";

export const quoteUrl = inquiryFor(null);

/** Owner-provided consultation form by travel preference, with an email alternative. */
export function QuoteAction({tripId,onEmail,onNavigate,className="primary",children,id,...props}) {
  const href=inquiryFor(tripId);
  const label=children || (href ? "Request a custom quote" : "Start planning");
  if (!href) return <span className="quote-action-group"><Button {...props} id={id} className={className} type="button" onClick={onEmail}>{label}</Button></span>;
  return <span className="quote-action-group">
    <Button {...props} id={id} className={className} component="a" href={href}
      target="_blank" rel="noopener noreferrer" onClick={onNavigate}>{label}</Button>
    <Button className="text-link quote-email-fallback" id={id ? id+"-email" : undefined}
      type="button" onClick={onEmail}>Email instead</Button>
  </span>;
}
