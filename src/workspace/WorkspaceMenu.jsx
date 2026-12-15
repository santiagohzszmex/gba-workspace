import React, { useEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import './workspaceMenu.css';

export default function WorkspaceMenu({ label, icon: Icon, entries, current }) {
  const details = useRef(null);
  const trigger = useRef(null);

  function close(focus = false) {
    if (!details.current?.open) return;
    details.current.open = false;
    if (focus) trigger.current.focus();
  }

  useEffect(() => {
    function outside(event) {
      if (!details.current?.contains(event.target)) close();
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, []);

  return <details className="gw-workspace-menu" ref={details} onKeyDown={event => {
    if (event.key === 'Escape' && details.current.open) { event.preventDefault(); close(true); }
  }}>
    <summary ref={trigger}>{Icon && <Icon size={16} aria-hidden="true" />}{label}<ChevronDown size={14} aria-hidden="true" /></summary>
    <ul aria-label={label}>{entries.map(({ id, label: itemLabel, icon: ItemIcon, action }) => <li key={id}>
      <button type="button" aria-current={id === current ? 'true' : undefined} onClick={() => { close(true); action(); }}>
        {ItemIcon && <ItemIcon size={16} aria-hidden="true" />}{itemLabel}
      </button>
    </li>)}</ul>
  </details>;
}
