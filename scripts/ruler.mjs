import * as E from "./engine.mjs";
// Optional native v14 ruler decoration; no changes to measurement or costs.
export function registerRuler(){
 const Base=CONFIG.Token?.rulerClass;if(!Base)return;
 CONFIG.Token.rulerClass=class DeedforgedRuler extends Base{
  _getSegmentStyle(waypoint){
   const style=super._getSegmentStyle(waypoint);
   try{
    const a=this.token?.actor;if(!game.settings.get(E.ID,"colorMovement")||!a?.isOwner||!E.combatFor(a)||!E.activeTurn(a)||waypoint.stage!=="planned")return style;
    const m=waypoint.measurement;
    const distance=E.strideState(a).difficult?m?.distance:Math.max(m?.distance??NaN,m?.cost??m?.distance??NaN);
    if(!Number.isFinite(distance)||distance<0)return style;
    const n=E.movementPlan(a,distance).n,color=n>a.system.action.value?0xdc5555:n>2?0xd6894d:n>1?0xe2b34d:0x66c993;
    return {...style,color};
   }catch{return style;}
  }
 };
}
