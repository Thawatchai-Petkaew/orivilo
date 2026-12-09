import { useId } from "react";

/*
 * Google's G for the sign-in button (ORV-347 `google-button-1`, row 28), a third-party mark that is
 * drawn as Google publishes it. Nothing is redrawn, recoloured or traced, and no profile repaints
 * it (its fills are its own, as the brand's pictures are never repainted).
 *
 * The source is one of the Web button files of Google's asset bundle (named by `GOOGLE_G` in
 * `google-g.data.ts`), kept unaltered as `google-g.source.svg`. `google-g.svg` is that file without
 * the button's own face (its white fill shape and its grey stroke shape) and with the view box set
 * to the G's own 20 by 20 box; this component draws its elements one for one, and
 * `google-g.test.ts` holds the file and the drawing to that. Google asks that the G stand on a white
 * ground: the fill of the button that holds it is for the owner to decide, never repainted here.
 */

/** The file's namespace on the `div` inside its `foreignObject`, kept as the file writes it. */
const XHTML = { xmlns: "http://www.w3.org/1999/xhtml" };

/**
 * The G at 20 px, hidden from the accessibility tree (the button's label names the action). Every
 * `id` of the file gets a prefix of this instance's own, so two G's on one page never share an id
 * and each `url(#...)` points at its own mask, filter or clip path.
 */
export function GoogleG() {
  const u = useId().replace(/[^A-Za-z0-9_-]/g, "");
  return (
    <svg
      width="20"
      height="20"
      viewBox="10 10 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <mask
        id={`${u}mask0_1298_12507`}
        style={{ maskType: "alpha" }}
        maskUnits="userSpaceOnUse"
        x="10"
        y="10"
        width="20"
        height="20"
      >
        <path
          d="M29.3987 18.1814H19.9849V22.0445H25.3598C25.1286 23.294 24.4294 24.3596 23.3676 25.0712C22.4746 25.6716 21.3266 26.0211 19.9849 26.0211C17.3864 26.0211 15.1823 24.2666 14.3947 21.9004C14.1952 21.2989 14.0853 20.6599 14.0853 19.9983C14.0853 19.3367 14.1952 18.6966 14.3947 18.0962C15.1823 15.7311 17.3864 13.9755 19.9849 13.9755C21.4524 13.9755 22.767 14.4816 23.8039 15.4713L26.6653 12.6057C24.936 10.9908 22.6786 10 19.9849 10C16.0832 10 12.705 12.2414 11.0618 15.5076C10.383 16.8592 10 18.3834 10 19.9994C10 21.6155 10.383 23.1396 11.0618 24.4913C12.705 27.7597 16.0832 30 19.9849 30C22.6797 30 24.9485 29.1137 26.6018 27.5861C28.4887 25.8452 29.5732 23.2702 29.5732 20.2275C29.5732 19.5182 29.5131 18.835 29.3987 18.1825V18.1814Z"
          fill="#E94FFF"
        />
      </mask>
      <g mask={`url(#${u}mask0_1298_12507)`}>
        <g filter={`url(#${u}filter0_f_1298_12507)`}>
          <g
            clipPath={`url(#${u}paint0_angular_1298_12507_clip_path)`}
            data-figma-skip-parse="true"
          >
            <g transform="matrix(0.00804129 -0.00805186 0.00804128 0.00805186 19.6819 19.7927)">
              <foreignObject x="-2105.64" y="-2105.64" width="4211.29" height="4211.29">
                <div
                  {...XHTML}
                  style={{
                    background:
                      "conic-gradient(from 90deg,rgba(255, 70, 65, 1) 0deg,rgba(255, 70, 65, 1) 4.14555deg,rgba(49, 134, 255, 1) 39.154deg,rgba(49, 134, 255, 1) 72.0044deg,rgba(0, 165, 183, 1) 96.7463deg,rgba(14, 188, 95, 1) 120.897deg,rgba(14, 188, 95, 1) 154.722deg,rgba(108, 196, 0, 1) 179.136deg,rgba(255, 204, 0, 1) 203.588deg,rgba(255, 211, 20, 1) 226.915deg,rgba(255, 204, 0, 1) 251.688deg,rgba(255, 106, 43, 1) 273.129deg,rgba(253, 70, 65, 1) 289.305deg,rgba(255, 70, 65, 1) 359.593deg,rgba(255, 70, 65, 1) 360deg)",
                    height: "100%",
                    width: "100%",
                    opacity: 1,
                  }}
                ></div>
              </foreignObject>
            </g>
          </g>
          <path
            d="M7.25922 19.7927C7.25922 12.6759 13.0209 6.90668 20.1283 6.90668C27.2357 6.90668 32.9973 12.6759 32.9973 19.7927C32.9973 26.9094 27.2357 32.6786 20.1283 32.6786C13.0209 32.6786 7.25921 26.9094 7.25922 19.7927Z"
            data-figma-gradient-fill={
              '{"type":"GRADIENT_ANGULAR","stops":[{"color":{"r":1.0,"g":0.27450981736183167,"b":0.25490197539329529,"a":1.0},"position":0.011515417136251926},{"color":{"r":0.19215686619281769,"g":0.52549022436141968,"b":1.0,"a":1.0},"position":0.10876122117042542},{"color":{"r":0.19215686619281769,"g":0.52549022436141968,"b":1.0,"a":1.0},"position":0.20001229643821716},{"color":{"r":0.0,"g":0.64705884456634521,"b":0.71764707565307617,"a":1.0},"position":0.26873961091041565},{"color":{"r":0.054901961237192154,"g":0.73725491762161255,"b":0.37254902720451355,"a":1.0},"position":0.33582508563995361},{"color":{"r":0.054901961237192154,"g":0.73725491762161255,"b":0.37254902720451355,"a":1.0},"position":0.42978334426879883},{"color":{"r":0.42528781294822693,"g":0.77231442928314209,"b":0.0,"a":1.0},"position":0.49760133028030396},{"color":{"r":1.0,"g":0.80000001192092896,"b":0.0,"a":1.0},"position":0.56552332639694214},{"color":{"r":1.0,"g":0.82745099067687988,"b":0.078431375324726105,"a":1.0},"position":0.63031959533691406},{"color":{"r":1.0,"g":0.80000001192092896,"b":0.0,"a":1.0},"position":0.69913208484649658},{"color":{"r":1.0,"g":0.41842123866081238,"b":0.16917318105697632,"a":1.0},"position":0.75869029760360718},{"color":{"r":0.99215686321258545,"g":0.27450981736183167,"b":0.25490197539329529,"a":1.0},"position":0.80362409353256226},{"color":{"r":1.0,"g":0.27450981736183167,"b":0.25490197539329529,"a":1.0},"position":0.99887031316757202}],"stopsVar":[{"color":{"r":1.0,"g":0.27450981736183167,"b":0.25490197539329529,"a":1.0},"position":0.011515417136251926},{"color":{"r":0.19215686619281769,"g":0.52549022436141968,"b":1.0,"a":1.0},"position":0.10876122117042542},{"color":{"r":0.19215686619281769,"g":0.52549022436141968,"b":1.0,"a":1.0},"position":0.20001229643821716},{"color":{"r":0.0,"g":0.64705884456634521,"b":0.71764707565307617,"a":1.0},"position":0.26873961091041565},{"color":{"r":0.054901961237192154,"g":0.73725491762161255,"b":0.37254902720451355,"a":1.0},"position":0.33582508563995361},{"color":{"r":0.054901961237192154,"g":0.73725491762161255,"b":0.37254902720451355,"a":1.0},"position":0.42978334426879883},{"color":{"r":0.42528781294822693,"g":0.77231442928314209,"b":0.0,"a":1.0},"position":0.49760133028030396},{"color":{"r":1.0,"g":0.80000001192092896,"b":0.0,"a":1.0},"position":0.56552332639694214},{"color":{"r":1.0,"g":0.82745099067687988,"b":0.078431375324726105,"a":1.0},"position":0.63031959533691406},{"color":{"r":1.0,"g":0.80000001192092896,"b":0.0,"a":1.0},"position":0.69913208484649658},{"color":{"r":1.0,"g":0.41842123866081238,"b":0.16917318105697632,"a":1.0},"position":0.75869029760360718},{"color":{"r":0.99215686321258545,"g":0.27450981736183167,"b":0.25490197539329529,"a":1.0},"position":0.80362409353256226},{"color":{"r":1.0,"g":0.27450981736183167,"b":0.25490197539329529,"a":1.0},"position":0.99887031316757202}],"transform":{"m00":16.082571029663086,"m01":16.082569122314453,"m02":3.5993347167968750,"m10":-16.103721618652344,"m11":16.103721618652344,"m12":19.792665481567383},"opacity":1.0,"blendMode":"NORMAL","visible":true}'
            }
          />
        </g>
        <g filter={`url(#${u}filter1_f_1298_12507)`}>
          <ellipse
            cx="20.0496"
            cy="20.2413"
            rx="5.39634"
            ry="2.83537"
            transform="rotate(24.4473 20.0496 20.2413)"
            fill="#3186FF"
          />
        </g>
        <g filter={`url(#${u}filter2_f_1298_12507)`}>
          <ellipse cx="33.3538" cy="18.2155" rx="7.43918" ry="3.09357" fill="#3186FF" />
        </g>
        <g filter={`url(#${u}filter3_f_1298_12507)`}>
          <ellipse cx="25.2744" cy="16.2195" rx="7.40854" ry="2.37805" fill="#FF4641" />
        </g>
        <g filter={`url(#${u}filter4_f_1298_12507)`}>
          <ellipse cx="29.5427" cy="12.9268" rx="7.40854" ry="2.37805" fill="#FF5B8B" />
        </g>
        <g filter={`url(#${u}filter5_f_1298_12507)`}>
          <ellipse cx="24.4817" cy="19.878" rx="8.5061" ry="3.10976" fill="#3186FF" />
        </g>
        <g filter={`url(#${u}filter6_f_1298_12507)`}>
          <ellipse
            cx="25.1842"
            cy="14.0197"
            rx="4.53882"
            ry="2.37805"
            transform="rotate(-28.6599 25.1842 14.0197)"
            fill="#FF4641"
          />
        </g>
      </g>
      <defs>
        <filter
          id={`${u}filter0_f_1298_12507`}
          x="5.25922"
          y="4.90668"
          width="29.7381"
          height="29.772"
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="1" result="effect1_foregroundBlur_1298_12507" />
        </filter>
        <clipPath id={`${u}paint0_angular_1298_12507_clip_path`}>
          <path d="M7.25922 19.7927C7.25922 12.6759 13.0209 6.90668 20.1283 6.90668C27.2357 6.90668 32.9973 12.6759 32.9973 19.7927C32.9973 26.9094 27.2357 32.6786 20.1283 32.6786C13.0209 32.6786 7.25921 26.9094 7.25922 19.7927Z" />
        </clipPath>
        <filter
          id={`${u}filter1_f_1298_12507`}
          x="12.9977"
          y="14.828"
          width="14.1038"
          height="10.8265"
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="1" result="effect1_foregroundBlur_1298_12507" />
        </filter>
        <filter
          id={`${u}filter2_f_1298_12507`}
          x="23.9146"
          y="13.1219"
          width="18.8784"
          height="10.1871"
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="1" result="effect1_foregroundBlur_1298_12507" />
        </filter>
        <filter
          id={`${u}filter3_f_1298_12507`}
          x="15.8659"
          y="11.8415"
          width="18.8171"
          height="8.7561"
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="1" result="effect1_foregroundBlur_1298_12507" />
        </filter>
        <filter
          id={`${u}filter4_f_1298_12507`}
          x="20.1341"
          y="8.54878"
          width="18.8171"
          height="8.7561"
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="1" result="effect1_foregroundBlur_1298_12507" />
        </filter>
        <filter
          id={`${u}filter5_f_1298_12507`}
          x="13.9756"
          y="14.7683"
          width="21.0122"
          height="10.2195"
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="1" result="effect1_foregroundBlur_1298_12507" />
        </filter>
        <filter
          id={`${u}filter6_f_1298_12507`}
          x="19.0404"
          y="9.0042"
          width="12.2878"
          height="10.0309"
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="1" result="effect1_foregroundBlur_1298_12507" />
        </filter>
      </defs>
    </svg>
  );
}
