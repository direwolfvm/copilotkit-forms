import { useState } from "react"
import iconDotGov from "@uswds/uswds/img/icon-dot-gov.svg"
import iconHttps from "@uswds/uswds/img/icon-https.svg"
import usFlag from "@uswds/uswds/img/us_flag_small.png"

/** USWDS government banner with the expandable panel, plus the demonstration notice. */
export default function GovernmentBanner() {
  const [expanded, setExpanded] = useState(false)

  return (
    <>
      <section aria-label="Official website of the United States government" className="usa-banner">
        <div className="usa-accordion">
          <header className="usa-banner__header">
            <div className="usa-banner__inner">
              <div className="grid-col-auto">
                <img alt="" aria-hidden="true" className="usa-banner__header-flag" src={usFlag} />
              </div>
              <div aria-hidden="true" className="grid-col-fill tablet:grid-col-auto">
                <p className="usa-banner__header-text">
                  An official website of the United States government
                </p>
                <p className="usa-banner__header-action">Here’s how you know</p>
              </div>
              <button
                aria-controls="gov-banner-default"
                aria-expanded={expanded}
                className="usa-accordion__button usa-banner__button"
                onClick={() => setExpanded((open) => !open)}
                type="button"
              >
                <span className="usa-banner__button-text">Here’s how you know</span>
              </button>
            </div>
          </header>
          <div
            className="usa-banner__content usa-accordion__content"
            hidden={!expanded}
            id="gov-banner-default"
          >
            <div className="grid-row grid-gap-lg">
              <div className="usa-banner__guidance tablet:grid-col-6">
                <img
                  alt=""
                  aria-hidden="true"
                  className="usa-banner__icon usa-media-block__img"
                  role="img"
                  src={iconDotGov}
                />
                <div className="usa-media-block__body">
                  <p>
                    <strong>Official websites use .gov</strong>
                    <br />A <strong>.gov</strong> website belongs to an official government
                    organization in the United States.
                  </p>
                </div>
              </div>
              <div className="usa-banner__guidance tablet:grid-col-6">
                <img
                  alt=""
                  aria-hidden="true"
                  className="usa-banner__icon usa-media-block__img"
                  role="img"
                  src={iconHttps}
                />
                <div className="usa-media-block__body">
                  <p>
                    <strong>Secure .gov websites use HTTPS</strong>
                    <br />A <strong>lock</strong> (
                    <span className="icon-lock">
                      <svg
                        aria-labelledby="banner-lock-description"
                        className="usa-banner__lock-image"
                        focusable="false"
                        height="64"
                        role="img"
                        viewBox="0 0 52 64"
                        width="52"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <title id="banner-lock-title">Lock</title>
                        <desc id="banner-lock-description">Locked padlock icon</desc>
                        <path
                          d="M26 0c10.493 0 19 8.507 19 19v9h3a4 4 0 0 1 4 4v28a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V32a4 4 0 0 1 4-4h3v-9C7 8.507 15.507 0 26 0zm0 8c-5.979 0-10.843 4.77-10.996 10.712L15 19v9h22v-9c0-6.075-4.925-11-11-11z"
                          fill="#000000"
                          fillRule="evenodd"
                        />
                      </svg>
                    </span>
                    ) or <strong>https://</strong> means you’ve safely connected to the .gov
                    website. Share sensitive information only on official, secure websites.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section
        aria-label="Demonstration notice"
        className="usa-site-alert usa-site-alert--info usa-site-alert--slim"
      >
        <div className="usa-alert">
          <div className="usa-alert__body">
            <p className="usa-alert__text">
              <strong>This is a demonstration.</strong> It shows how this software could work and is
              not a functioning government service. Do not enter real or sensitive information.
            </p>
          </div>
        </div>
      </section>
    </>
  )
}
