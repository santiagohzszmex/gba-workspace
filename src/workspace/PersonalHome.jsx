import React from 'react';
import { DESK_RULES, HOME_WIDGETS, deskToHome, homeToDesk, isOriginalHome } from './personalModel.mjs';
import HomeDesk from './HomeKit.jsx';
import { dayForm } from './PersonalDay.jsx';

// Mi espacio · Los widgets del inicio. render[id](form) dibuja cada uno; layout y onChange vienen de PersonalSpace, que
// los guarda en la cuenta. En el celular no se usa el acomodo guardado: ahí el inicio es fijo.
const FORMS = { classes: { pick: dayForm, narrow: 'v' }, upcoming: { forms: ['s', 'm', 'l'], narrow: 'l' } };

export default function PersonalHome({ layout, available, render, onChange, onReset }) {
  const widgets = Object.fromEntries(Object.keys(HOME_WIDGETS).map(id => [id, { ...FORMS[id], optional: HOME_WIDGETS[id].optional, render: render[id] }]));
  return <HomeDesk widgets={widgets} rules={DESK_RULES} available={available} layout={homeToDesk(layout, available)} natural={isOriginalHome(layout)}
    onChange={desk => onChange(deskToHome(desk, layout, available))} onReset={onReset} />;
}
