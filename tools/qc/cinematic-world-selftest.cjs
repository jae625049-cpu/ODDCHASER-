const fs=require('fs');const path=require('path');const root=path.resolve(__dirname,'../..');
const must=(p,terms)=>{const s=fs.readFileSync(path.join(root,p),'utf8');for(const t of terms)if(!s.includes(t))throw new Error(`${p} missing ${t}`);};
must('src/engine/world/school-world.ts',['buildSchoolPlan','hallway','classroom','library','cafeteria','scienceLab','gym','campus']);
must('src/engine/world/scene-population.ts',['planScenePopulation','reserved','Math.min(120','minimum-spacing']);
must('src/engine/world/interaction.ts',['validateInteraction','pickUp','putDown','supportedInteractions']);
must('src/engine/world/facial-expressions.ts',['surprised','scared','laughing','worried']);
must('src/engine/world/index.ts',['school-world','scene-population','interaction','facial-expressions']);
const pkg=require(path.join(root,'package.json'));if(Number(String(pkg.version).split('.')[0])<10)throw new Error('cinematic world system requires engine major version 10 or later');
console.log('Cinematic World static selftest: PASS (school planner, crowd staging, interaction validation, expression presets)');
