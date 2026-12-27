import { rpc } from '../ui';
export function peopleApi({unitId,projectId,areaId,deliverableId,mutate}){
 return {load:()=>rpc('workspace_members_snapshot',{p_unit_id:unitId,p_project_id:projectId || null,p_area_id:areaId || null,p_deliverable_id:deliverableId || null}),findProfile:gbaId=>rpc('workspace_find_profile',{p_unit_id:unitId,p_gba_id:gbaId}),mutate,
  // Sólo en estudios creados desde la app: quién no ha respondido su invitación.
  invited:()=>rpc('workspace_studio_invited',{p_unit_id:unitId}),cancelInvite:userId=>rpc('workspace_studio_cancel_invite',{p_unit_id:unitId,p_user_id:userId})};
}
