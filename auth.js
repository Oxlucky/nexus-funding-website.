const SUPABASE_URL = "https://envtjllyrktyuhqazqmo.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_WUPyeknbVARFOtlrql4TMA_mMaGmlMU";
const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const form=document.getElementById("authForm"),loginTab=document.getElementById("loginTab"),signupTab=document.getElementById("signupTab");
const nameField=document.getElementById("nameField"),fullName=document.getElementById("fullName"),heading=document.getElementById("heading"),intro=document.getElementById("intro");
const submitButton=document.getElementById("submitButton"),message=document.getElementById("message"),forgotButton=document.getElementById("forgotButton");
const passwordInput=document.getElementById("password");
const confirmPasswordField=document.getElementById("confirmPasswordField"),confirmPasswordInput=document.getElementById("confirmPassword");
let mode="login";
const authParams=new URLSearchParams(window.location.search);
const requestedReturn=authParams.get("return_to");
function getSafeReturnTo(){if(!requestedReturn||requestedReturn.startsWith("/")||requestedReturn.includes("://")||requestedReturn.startsWith("//"))return "dashboard.html";return requestedReturn;}
function showMessage(text,error=false){message.textContent=text;message.classList.toggle("error",error);message.style.display="block";}
function setMode(next){
 mode=next;message.style.display="none";
 const signup=mode==="signup";
 loginTab.classList.toggle("active",mode==="login");signupTab.classList.toggle("active",signup);
 nameField.hidden=!signup;fullName.required=signup;
 confirmPasswordField.hidden=mode!=="recovery";confirmPasswordInput.required=mode==="recovery";
 loginTab.hidden=mode==="recovery";signupTab.hidden=mode==="recovery";
 forgotButton.hidden=mode!=="login";
 const label=document.querySelector('label[for="password"]');
 if(mode==="recovery"){
  heading.textContent="Choose a new password.";intro.textContent="Enter a new password for your NEXUS FUNDING account.";
  label.textContent="New password";passwordInput.autocomplete="new-password";submitButton.textContent="Save new password";
 }else{
  heading.textContent=signup?"Create your trader account.":"Welcome back.";
  intro.textContent=signup?"Register with your name and email to create your NEXUS FUNDING account.":"Sign in to access your NEXUS FUNDING trader account.";
  label.textContent="Password";passwordInput.autocomplete=signup?"new-password":"current-password";submitButton.textContent=signup?"Create account":"Login securely";
 }
}
loginTab.addEventListener("click",()=>setMode("login"));
signupTab.addEventListener("click",()=>setMode("signup"));
forgotButton.addEventListener("click",async()=>{
 const email=document.getElementById("email").value.trim();
 if(!email){showMessage("Enter your registered email address first.",true);return;}
 forgotButton.disabled=true;
 try{
  const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+"/auth.html?mode=recovery"});
  if(error)throw error;
  showMessage("Password reset email sent. Open the email and follow its link to choose a new password.");
 }catch(error){showMessage(error.message||"We could not send the reset email. Please try again.",true);}
 finally{forgotButton.disabled=false;}
});
form.addEventListener("submit",async event=>{
 event.preventDefault();message.style.display="none";submitButton.disabled=true;
 const originalButtonText=submitButton.textContent;
 submitButton.textContent=mode==="signup"?"Creating account…":mode==="recovery"?"Updating password…":"Logging in…";
 try{
  const email=document.getElementById("email").value.trim(),password=passwordInput.value;
  if(mode==="recovery"){
   if(password!==confirmPasswordInput.value){showMessage("The passwords do not match. Please enter the same password in both fields.",true);return;}
   const {error}=await client.auth.updateUser({password});
   if(error)throw error;
   form.reset();setMode("login");
   showMessage("Your password has been updated. You can now log in with your new password.");
  }else if(mode==="signup"){
   const {data,error}=await client.auth.signUp({email,password,options:{data:{full_name:fullName.value.trim()},emailRedirectTo:window.location.origin+"/auth.html?return_to="+encodeURIComponent(getSafeReturnTo())}});
   if(error)throw error;
   if(data.session){showMessage("Your account has been created. Opening your trader dashboard…");window.location.assign(getSafeReturnTo());}
   else showMessage("Registration received. Check your email for a verification link, then return here to log in.");
   form.reset();
  }else{
   const {error}=await client.auth.signInWithPassword({email,password});
   if(error)throw error;
   showMessage("Login successful. Opening your trader dashboard…");
   window.location.assign(getSafeReturnTo());
  }
 }catch(error){showMessage(error.message||"We could not complete that request. Please try again.",true);}
 finally{submitButton.disabled=false;submitButton.textContent=originalButtonText;}
});
if(new URLSearchParams(window.location.search).get("mode")==="recovery")setMode("recovery");
