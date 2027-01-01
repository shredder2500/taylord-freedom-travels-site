import React from "react";
import {Button} from "@mui/material";
import {siteLinks, verifiedHttps} from "./site-config.js";

export const quoteUrl = verifiedHttps(siteLinks.inquiryForm);

/** Owner-verified online quote form is the primary action when configured.
 * The email-draft workflow always remains an explicit local alternative. */
export function QuoteAction({onEmail, onNavigate, className="primary", children="Request a quote", id, ...props}) {
  if (!quoteUrl) return <Button {...props} id={id} className={className} type="button" onClick={onEmail}>{children}</Button>;
  return <>
    <Button {...props} id={id} className={className} component="a" href={quoteUrl}
      target="_blank" rel="noopener noreferrer" onClick={onNavigate}>{children}</Button>
    <Button className="text-link quote-email-fallback" id={id ? id+"-email" : undefined}
      type="button" onClick={onEmail}>Email instead</Button>
  </>;
}
