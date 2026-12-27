import React from 'react';
import { DESK_RULES, HOME_WIDGETS, deskToHome, homeToDesk, isOriginalHome } from './personalModel.mjs';
import { useMentis } from './mentisContext.mjs';
import HomeDesk from './HomeKit.jsx';
import { dayForm } from './PersonalDay.jsx';

// Mi espacio · Los widgets del inicio. render[id](form) dibuja cada uno; layout y onChange vienen de PersonalSpace, que
// los guarda en la cuenta. El teléfono tiene su propio acomodo (phone, onPhone): moverlo ahí no mueve la computadora.
const FORMS = { classes: { pick: dayForm, narrow: 'v' }, upcoming: { forms: ['s', 'm', 'l'], narrow: 'l' }, habits: { narrow: 'm' } };

// Con Mentis: él y lo primero de tu día comparten la fila de arriba.
function withMentis(mentis, available) {
  const first = ['classes', 'upcoming', 'docs'].find(id => available.includes(id));
  return { rules: { mentis: mentis.rule, ...DESK_RULES }, available: ['mentis', ...available],
    start: [{ id: 'mentis' }, { id: first, w: 14 }, ...['classes', 'upcoming', 'habits', 'grades', 'docs'].filter(id => id !== first).map(id => ({ id }))] };
}

export default function PersonalHome({ layout, available, render, onChange, onReset, phone, onPhone }) {
  const mentis = useMentis();
  const widgets = { ...(mentis && { mentis: mentis.widget }), ...Object.fromEntries(Object.keys(HOME_WIDGETS).map(id => [id, { ...FORMS[id], optional: HOME_WIDGETS[id].optional, render: render[id] }])) };
  const desk = mentis ? withMentis(mentis, available) : { rules: DESK_RULES, available };
  return <HomeDesk widgets={widgets} rules={desk.rules} available={desk.available} natural={isOriginalHome(layout)}
    layout={homeToDesk(layout, desk.available, desk.rules, desk.start)} onChange={next => onChange(deskToHome(next, layout, desk.available))} onReset={onReset} phone={phone} onPhone={onPhone} />;
}
