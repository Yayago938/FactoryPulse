export function seedData(){
  const now = Date.now();
  const ago = minutes => new Date(now - minutes * 60000).toISOString();
  const later = minutes => new Date(now + minutes * 60000).toISOString();
  return {
    workers:[
      {id:'W-01',name:'Rahul Sharma',role:'CNC Operator',skills:['CNC'],attendance:'Present',shiftId:'S-1'},
      {id:'W-02',name:'Priya Nair',role:'CNC Operator',skills:['CNC','Inspection'],attendance:'Present',shiftId:'S-1'},
      {id:'W-03',name:'Arjun Patel',role:'Press Operator',skills:['Press'],attendance:'Present',shiftId:'S-1'},
      {id:'W-04',name:'Meera Iyer',role:'Assembly Lead',skills:['Assembly'],attendance:'Present',shiftId:'S-1'},
      {id:'W-05',name:'Sanjay Rao',role:'Maintenance Technician',skills:['Maintenance','CNC'],attendance:'Present',shiftId:'S-1'},
      {id:'W-06',name:'Aisha Khan',role:'Quality Inspector',skills:['Inspection'],attendance:'Present',shiftId:'S-1'},
      {id:'W-07',name:'Dev Singh',role:'CNC Operator',skills:['CNC'],attendance:'Absent',shiftId:'S-2'},
      {id:'W-08',name:'Nisha Gupta',role:'Assembly Operator',skills:['Assembly'],attendance:'Present',shiftId:'S-2'},
      {id:'W-09',name:'Vikram Das',role:'Maintenance Technician',skills:['Maintenance'],attendance:'Present',shiftId:'S-2'},
      {id:'W-10',name:'Leena Joseph',role:'Press Operator',skills:['Press'],attendance:'Present',shiftId:'S-2'}
    ],
    shifts:[{id:'S-1',name:'Morning',start:'06:00',end:'14:00',required:6},{id:'S-2',name:'Evening',start:'14:00',end:'22:00',required:4},{id:'S-3',name:'Night',start:'22:00',end:'06:00',required:0}],
    machines:[
      {id:'M-02',name:'CNC Mill 02',type:'CNC Mill',operations:['CNC'],skill:'CNC',status:'Operating',hours:172,interval:200,lastMaintenance:ago(60*24*18),nextMaintenance:later(60*24*12)},
      {id:'M-04',name:'CNC Mill 04',type:'CNC Mill',operations:['CNC'],skill:'CNC',status:'Idle',hours:74,interval:200,lastMaintenance:ago(60*24*9),nextMaintenance:later(60*24*25)},
      {id:'M-05',name:'Hydraulic Press',type:'Press',operations:['Press'],skill:'Press',status:'Operating',hours:148,interval:180,lastMaintenance:ago(60*24*13),nextMaintenance:later(60*24*6)},
      {id:'M-06',name:'Assembly Cell A',type:'Assembly',operations:['Assembly'],skill:'Assembly',status:'Operating',hours:90,interval:160,lastMaintenance:ago(60*24*11),nextMaintenance:later(60*24*15)},
      {id:'M-07',name:'Optical Inspector',type:'Inspection',operations:['Inspection'],skill:'Inspection',status:'Idle',hours:58,interval:120,lastMaintenance:ago(60*24*6),nextMaintenance:later(60*24*19)},
      {id:'M-08',name:'CNC Lathe 08',type:'CNC Lathe',operations:['CNC'],skill:'CNC',status:'Idle',hours:191,interval:200,lastMaintenance:ago(60*24*22),nextMaintenance:later(60*24*4)},
      {id:'M-09',name:'Stamping Press',type:'Press',operations:['Press'],skill:'Press',status:'Under Maintenance',hours:178,interval:180,lastMaintenance:ago(60*24*30),nextMaintenance:ago(60*24)}
    ],
    tasks:[
      {id:'T-101',product:'Precision metal brackets',operation:'CNC',target:500,completed:300,start:ago(180),deadline:later(180),workerId:'W-01',machineId:'M-02',shiftId:'S-1',status:'In Progress'},
      {id:'T-102',product:'Motor mounting plates',operation:'Press',target:800,completed:470,start:ago(130),deadline:later(230),workerId:'W-03',machineId:'M-05',shiftId:'S-1',status:'In Progress'},
      {id:'T-103',product:'Valve housing kits',operation:'Assembly',target:300,completed:185,start:ago(145),deadline:later(215),workerId:'W-04',machineId:'M-06',shiftId:'S-1',status:'In Progress'},
      {id:'T-104',product:'Bearing sleeves',operation:'CNC',target:420,completed:0,start:later(80),deadline:later(440),workerId:null,machineId:null,shiftId:'S-2',status:'Planned'}
    ],
    incidents:[{id:'I-01',title:'Oil spill near press line',description:'Small spill contained and area marked for cleanup.',severity:'Medium',location:'Press bay',machineId:'M-05',reportedBy:'W-06',reportedAt:ago(75),status:'Under Review',notes:''}],
    faults:[],
    tickets:[{id:'MT-01',machineId:'M-09',faultId:null,issue:'Hydraulic seal replacement',priority:'High',technicianId:'W-09',scheduledAt:later(60*20),status:'Scheduled',notes:'Parts on hand.',completedAt:null}],
    reassignments:[], dismissals:[], activity:[{id:'A-01',at:ago(45),text:'Morning production checks completed'},{id:'A-02',at:ago(75),text:'Safety incident reported near press line'}]
  };
}
