Component({options:{addGlobalClass:true},properties:{promise:Object},methods:{action(){this.triggerEvent('action',{action:this.data.promise.ctaAction||'tours',promise:this.data.promise});}}});
