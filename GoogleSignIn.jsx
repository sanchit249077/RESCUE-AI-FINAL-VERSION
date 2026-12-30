import React, { useEffect, useRef, useState } from "react";
import { base44 } from "./base44Client";
import { safeReturnTo } from "./authReturnTo";

let client;
function loadClient() {
  if (!client)
    client = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.onload = () => resolve(window.google.accounts.id);
      script.onerror = () => {
        client = undefined;
        reject(new Error("Google sign-in unavailable"));
      };
      document.head.append(script);
    });
  return client;
}
export default function GoogleSignIn() {
  const container = useRef(null);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    async function setup() {
      const { public_settings } = await base44.app.getPublicSettings();
      if (!active || !public_settings.googleClientId) return;
      const google = await loadClient();
      if (!active) return;
      google.initialize({
        client_id: public_settings.googleClientId,
        callback: async ({ credential }) => {
          if (!active) return;
          try {
            const result = await base44.auth.loginWithGoogle(credential);
            if (active) {
              base44.auth.setToken(result.access_token);
              window.location.assign(safeReturnTo());
            }
          } catch (err) {
            if (active) setError(err.message);
          }
        },
      });
      google.renderButton(container.current, {
        theme: "outline",
        size: "large",
        text: "continue_with",
        width: Math.min(400, container.current.clientWidth),
      });
      setVisible(true);
    }
    setup().catch(() => {
      if (active) setError("Google sign-in is unavailable. Use email instead.");
    });
    return () => {
      active = false;
    };
  }, []);
  return (
    <>
      <div className="flex justify-center" ref={container} />
      {error && (
        <p role="alert" className="text-sm text-red-700 my-3">
          {error}
        </p>
      )}
      {visible && (
        <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
          <hr className="flex-1" />
          OR
          <hr className="flex-1" />
        </div>
      )}
    </>
  );
}
