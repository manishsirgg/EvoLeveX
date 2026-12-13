import {DiscoveryArt} from './discovery-art'
export function ModuleArt({module}:{module:'daily'|'tv'|'circle'|'vault'|'store'}){
 return <DiscoveryArt name={module} className="experience-module-art"/>
}
