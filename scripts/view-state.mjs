// Save UI state before Foundry replaces a system window. Restore only the
// same screen; new tabs/dialog pages may begin at their natural first row.
const scrollSelectors=[".window-content",".df-scroll",".df-dialog",".df-catalog-list",".df-choice-long"];
function roots(root,selector){return root?.querySelectorAll?[...root.querySelectorAll(selector)]:[];}
function scrollKey(el,selector,index){return el.dataset?.dfScrollKey??(selector+":"+index);}
function detailKey(el,index){return el.dataset?.itemId?"item:"+el.dataset.itemId:el.dataset?.dfGroup?"group:"+el.dataset.dfGroup:el.dataset?.dfViewKey??("details:"+index+":"+(el.querySelector?.("summary")?.textContent??"").trim().slice(0,80));}
export function captureView(root){
 const scroll={},details={};
 for(const selector of scrollSelectors)roots(root,selector).forEach((el,index)=>{scroll[scrollKey(el,selector,index)]={top:el.scrollTop??0,left:el.scrollLeft??0};});
 roots(root,"details").forEach((el,index)=>details[detailKey(el,index)]=!!el.open);return {scroll,details};
}
export function restoreView(root,state){
 if(!state)return;
 roots(root,"details").forEach((el,index)=>{const key=detailKey(el,index);if(Object.hasOwn(state.details??{},key))el.open=state.details[key];});
 for(const selector of scrollSelectors)roots(root,selector).forEach((el,index)=>{const value=state.scroll?.[scrollKey(el,selector,index)];if(value){el.scrollTop=value.top;el.scrollLeft=value.left;}});
}
export const PreserveView=Base=>class extends Base{
 async _preRender(context,options){if(this.element?.querySelectorAll)this.dfView=captureView(this.element);await super._preRender?.(context,options);}
 async _onRender(context,options){await super._onRender?.(context,options);restoreView(this.element,this.dfView);}
};
