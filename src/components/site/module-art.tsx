import Image from 'next/image'
export function ModuleArt({module}:{module:'daily'|'tv'|'circle'|'vault'|'store'}){
 return <Image className="experience-module-art" src={'/brand/discovery/'+module+'.svg'} alt="" width={512} height={256} unoptimized/>
}
