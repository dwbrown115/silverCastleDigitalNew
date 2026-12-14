import { useEffect, useRef, useState } from "react";
import "./navbar.scss";

function Navbar() {
  const [open, setOpen] = useState(false);
  const menuButton = useRef(null);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape" && open) {
        setOpen(false);
        menuButton.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const close = () => setOpen(false);

  return (
    <header className="site-header">
      <div className="container header-inner">
        <a className="brand" href="/#hero" onClick={close} aria-label="Silvercastle Digital home">
          <img src="/silverCastleDigitalLogoVector.svg" alt="" width="414" height="512" />
          <span>Silvercastle Digital</span>
        </a>
        <a className="nav-shop" href="https://shop.silvercastledigital.com/" onClick={close}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round">
            <path d="M5 7h14l1 14H4L5 7Z" />
            <path d="M9 10V6a3 3 0 0 1 6 0v4" />
          </svg>
          Shop
        </a>
        <button ref={menuButton} className="menu-button" type="button" aria-expanded={open} aria-controls="site-navigation" onClick={() => setOpen(!open)}>
          {open ? "Close" : "Menu"}<span aria-hidden="true">{open ? "−" : "+"}</span>
        </button>
        <nav id="site-navigation" className={open ? "site-navigation is-open" : "site-navigation"} aria-label="Main navigation">
          <a href="/#projects" onClick={close}>Projects</a>
          <a href="/#approach" onClick={close}>Approach</a>
          <a className="nav-support" href="https://buymeacoffee.com/silvercastledigital" target="_blank" rel="noreferrer" onClick={close}>Support my work <span aria-hidden="true">↗</span></a>
          <a className="nav-cta" href="/#contact" onClick={close}>Start a conversation <span aria-hidden="true">↗</span></a>
        </nav>
      </div>
    </header>
  );
}

export default Navbar;
