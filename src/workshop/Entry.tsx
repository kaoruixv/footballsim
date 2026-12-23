import {deferredView} from '../components/deferredView'

export const Workshop=deferredView(()=>import('./Workshop').then(m=>m.Workshop))
