// Grana · Estudios en la demostración local (`&estudios=1`): crear uno, aceptar una invitación y salirse. Todo vive en memoria.
import { DEMO_ACTORS, createWorkflowDemo } from './workflowDemo';

const EMPTY_LISTS = ['projects', 'areas', 'tasks', 'members', 'events', 'audit', 'versions', 'comments', 'assignments', 'grants', 'delegations', 'approvedDocuments', 'references', 'supportDocuments', 'dependencies', 'mentionNotices'];
const emptyState = me => ({ ...createWorkflowDemo(), ...Object.fromEntries(EMPTY_LISTS.map(key => [key, []])), supportHistory: {}, taskReferences: {},
  referenceStorage: { capacity_bytes: 1_000_000_000, used_bytes: 0, gateway_url: null }, members: [{ user_id: me.id, display_name: me.name, handle: me.id, membership_status: 'active' }] });

export function createStudiosDemo() {
  const studios = new Map(); let sequence = 0;
  let invitations = [{ unit_id: 'studio-demo-bruma', name: 'Estudio Bruma', from: 'Lucía Ferrer', handle: 'lucia.ferrer', created_at: new Date().toISOString() }];
  // `projects` lleva '' para que los permisos del estudio valgan antes de la primera producción.
  const add = (id, name, person, owner) => {
    const actor = { ...DEMO_ACTORS.direction, id: person.id, name: person.name, role: owner ? 'gimg_direction' : 'gimg_viewer', platformOwner: false, keynotesAccess: false, delegated: undefined, area: undefined, projects: owner ? [''] : [] };
    studios.set(id, { unit: { id, name, studio: true, owner }, actor, state: emptyState(actor) });
    return { id, name };
  };
  return {
    get: id => studios.get(id) || null,
    // Los permisos de la demo miran esta lista: se pone al día con lo que se va creando.
    sync(id, state) { const studio = studios.get(id); if (studio?.unit.owner) studio.actor.projects = ['', ...state.projects.map(item => item.id)]; },
    context: () => ({ units: [...studios.values()].map(item => ({ ...item.unit })), can_create_studio: ![...studios.values()].some(item => item.unit.owner), studio_invitations: [...invitations] }),
    create: (name, person) => add(`studio-demo-${++sequence}`, name.trim().replace(/\s+/g, ' '), person, true),
    rename(id, name) { studios.get(id).unit.name = name.trim().replace(/\s+/g, ' '); },
    answer(id, accept, person) { const found = invitations.find(item => item.unit_id === id); invitations = invitations.filter(item => item !== found); if (accept && found) add(id, found.name, person, false); },
    leave(id) { studios.delete(id); },
  };
}
