/** Runtime asset URL, independent of the application's JavaScript bundle location. */
export function typographyAssetUrl(file:string):URL {
 if(typeof location!=='undefined') return new URL(`/typography/${file}`,location.href);
 return new URL(`../../dist/${file}`,import.meta.url);
}
