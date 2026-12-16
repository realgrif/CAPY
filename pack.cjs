const fs=require('fs');
function asset(dir,name,json){
 const base='Animations/'+dir+'/'+name;
 return {atlas:fs.readFileSync(base+'.atlas','utf8'),data:JSON.parse(fs.readFileSync('Animations/'+dir+'/'+json+'.json')),src:'data:image/png;base64,'+fs.readFileSync(base+'.png','base64')};
}
fs.writeFileSync('sprites.js','const sprites='+JSON.stringify([asset('Capybara','capybara','capybaracapybara'),asset('Barrier','skeleton','skeletonbar')])+';');
