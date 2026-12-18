export type InteractionKind='open'|'close'|'sit'|'stand'|'inspect'|'use'|'read'|'talk'|'pickUp'|'putDown'|'eat'|'write';
export type InteractableType='door'|'chair'|'sofa'|'desk'|'monitor'|'book'|'phone'|'cabinet'|'table'|'food'|'whiteboard'|'machine';
const ALLOWED:Record<InteractableType,InteractionKind[]>={door:['open','close'],chair:['sit','stand'],sofa:['sit','stand'],desk:['write','inspect','use'],monitor:['use','inspect'],book:['read','pickUp','putDown'],phone:['use','pickUp','putDown'],cabinet:['open','close','inspect'],table:['putDown','pickUp','eat'],food:['eat','pickUp'],whiteboard:['write','inspect'],machine:['use','inspect']};
export type InteractionRequest={actorId:string;targetId:string;targetType:InteractableType;action:InteractionKind;at:number};
export type InteractionValidation={ok:boolean;reason?:string;request:InteractionRequest};
/** Validates semantic interaction requests; animation/physics execution remains in the shot action layer. */
export function validateInteraction(r:InteractionRequest):InteractionValidation{
 if(!r.actorId||!r.targetId)return{ok:false,reason:'actorId and targetId are required',request:r};
 if(!Number.isFinite(r.at)||r.at<0)return{ok:false,reason:'at must be a non-negative shot-relative time',request:r};
 return ALLOWED[r.targetType]?.includes(r.action)?{ok:true,request:r}:{ok:false,reason:`${r.action} is not supported for ${r.targetType}`,request:r};
}
export function supportedInteractions(type:InteractableType):InteractionKind[]{return [...ALLOWED[type]];}
