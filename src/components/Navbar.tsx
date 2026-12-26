import React from 'react';

export const Navbar: React.FC = () => {
  return (
    <header className="signal-nav">
      <div className="signal-nav-inner">
        <div className="signal-brand">
          <div className="signal-brand-mark" aria-hidden="true">
            A
          </div>
          <div>
            <h1 className="signal-brand-name">AEROCITY</h1>
            <div className="signal-brand-meta">Urban wind instrument · Astana</div>
          </div>
        </div>
      </div>
    </header>
  );
};
