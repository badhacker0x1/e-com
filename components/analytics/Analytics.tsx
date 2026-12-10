import Script from "next/script";
import { CLARITY_ORIGINS, clarityId, metaPixelId } from "@/lib/analytics";

/**
 * Renders nothing at all unless an id is configured, so a development or
 * self-hosted copy makes no third-party requests by default.
 *
 * Note for launch: these scripts track visitors. If you ever sell into the EU
 * or UK you need a consent banner gating them; inside Bangladesh there is no
 * equivalent requirement today. They are deliberately mounted in the
 * storefront layout only, never in /admin.
 */
export function Analytics() {
  const pixel = metaPixelId();
  const clarity = clarityId();

  if (!pixel && !clarity) return null;

  return (
    <>
      {pixel ? (
        <>
          <Script id="meta-pixel" strategy="afterInteractive">
            {`!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window,document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init','${pixel}');fbq('track','PageView');`}
          </Script>
          <noscript>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              height="1"
              width="1"
              style={{ display: "none" }}
              alt=""
              src={`https://www.facebook.com/tr?id=${pixel}&ev=PageView&noscript=1`}
            />
          </noscript>
        </>
      ) : null}

      {clarity ? (
        <Script id="ms-clarity" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){
c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
t=l.createElement(r);t.async=1;t.src="${CLARITY_ORIGINS.script}/tag/"+i;
y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
})(window,document,"clarity","script","${clarity}");`}
        </Script>
      ) : null}
    </>
  );
}
