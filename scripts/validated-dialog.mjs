// Validated forms keep the same live DOM until Save succeeds or the user cancels.
import {esc,wireChoiceFilters} from "./choices.mjs";
export const issue=(field,message)=>({field,message});
export const validation=(errors=[],value=null)=>({errors,value});
export const readFields=form=>Object.fromEntries(new FormData(form));
export function validationMarkup(){return '<div class="df-validation" data-validation-status role="status" aria-live="polite"><div class="df-validation-title" data-validation-summary>Complete the required fields.</div><ul data-validation-errors></ul></div>'}
export function paintValidation(root,result,{attempted=false}={}){
 const panel=root?.querySelector?.("[data-validation-status]");if(!panel)return;
 const errors=result.errors??[];panel.dataset.state=errors.length?"missing":"ready";
 const summary=panel.querySelector("[data-validation-summary]"),list=panel.querySelector("[data-validation-errors]");
 if(summary)summary.textContent=errors.length?`${errors.length} ${errors.length===1?"item needs":"items need"} attention` : "Ready to save — all required information is complete";
 if(list){list.replaceChildren();for(const e of errors){const li=list.ownerDocument.createElement("li");li.textContent=e.message;list.append(li);}}
 const names=new Set(errors.map(e=>e.field).filter(Boolean));
 for(const control of root.querySelectorAll("[name]")){
  if(names.has(control.name)&&attempted&&!control.disabled)control.setAttribute("aria-invalid","true");
  else control.removeAttribute("aria-invalid");
 }
}
export async function validatedDialog({title,label="Save",width=660,content,validate,wire=null,initial={}}){
 const Base=foundry.applications.api.DialogV2;
 const wrap=(value)=>`<div class="df-dialog df-validated">${validationMarkup()}${content(value)}</div>`;
 // Headless API shims used by automated contract tests do not provide the class.
 // Keep validation authoritative in this path too, preserving entered values on retry.
 if(typeof Base!=="function"){
  let draft={...initial};
  for(;;){const f=await Base.wait({classes:["deedforged-dialog"],window:{title,resizable:true},position:{width},content:wrap(draft),rejectClose:false,buttons:[{action:"cancel",label:"Cancel",callback:()=>null},{action:"confirm",label,default:true,callback:(_e,b)=>readFields(b.form)}]});
   if(!f||f==="cancel"||f.nav==="cancel")return null;const result=validate(f);if(!result.errors.length)return result.value;draft={...f};
  }
 }
 return new Promise((resolve,reject)=>{
  let accepted=null,attempted=false,done=false;
  const finish=value=>{if(!done){done=true;resolve(value)}};
  class ValidatedDialog extends Base{
   async _onRender(context,options){
    await super._onRender(context,options);const root=this.element,form=this.form??root?.querySelector?.("form");if(!form)return;
    if(form.dataset.dfValidatedWired)return;form.dataset.dfValidatedWired="1";form.noValidate=true;wireChoiceFilters(root);wire?.(root,form);
    const refresh=()=>paintValidation(root,validate(readFields(form)),{attempted});
    form.addEventListener("input",refresh);form.addEventListener("change",refresh);refresh();
   }
   async _onSubmit(button,event){
    if(button?.dataset?.action==="confirm"){
     const form=button.form??this.form;const result=validate(readFields(form));attempted=true;paintValidation(this.element,result,{attempted});
     if(result.errors.length){event?.preventDefault?.();event?.stopImmediatePropagation?.();const first=result.errors[0].field;const bad=first&&[...form.elements].find(el=>el.name===first&&!el.disabled);bad?.focus?.({preventScroll:true});return this;}
     accepted=result.value;
    }else accepted=null;
    return super._onSubmit(button,event);
   }
  }
  // An actual HTML element avoids the string sanitizer removing form-specific
  // attributes such as conditional controls. All dynamic labels/values are escaped.
  const element=document.createElement("div");element.innerHTML=wrap(initial);
  const dialog=new ValidatedDialog({classes:["deedforged-dialog","df-validated-window"],window:{title,resizable:true},position:{width},content:element,modal:false,rejectClose:false,buttons:[{action:"cancel",label:"Cancel"},{action:"confirm",label,default:true}],submit:()=>accepted});
  dialog.addEventListener("close",()=>finish(accepted),{once:true});
  Promise.resolve(dialog.render({force:true})).catch(reject);
 });
}
