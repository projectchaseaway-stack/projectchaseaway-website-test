// Ribbed toroidal study. Each rib travels around the cross section separately.
export function sculpturePoint(u, v) {
  const radius = 1.42 + 0.14 * Math.cos(3 * u + 0.4);
  const ripple = 1 + 0.012 * Math.cos(u * 96);
  const radial = radius + ripple * (0.41 * Math.cos(v) * Math.cos(1.5*u) - 0.65 * Math.sin(v) * Math.sin(1.5*u));
  const depth = ripple * (0.41 * Math.cos(v) * Math.sin(1.5*u) + 0.65 * Math.sin(v) * Math.cos(1.5*u));
  const x = radial * Math.cos(u), y = radial * Math.sin(u), z = depth + .48 * Math.sin(2*u+.8);
  const yy = .76*y - .65*z, zz=.65*y+.76*z;
  return [.92*x-.39*yy,.39*x+.92*yy,zz];
}
export function surface(u,v) {
  const p=sculpturePoint(u,v), a=sculpturePoint(u+.0001,v), b=sculpturePoint(u,v+.0001);
  const ax=a[0]-p[0],ay=a[1]-p[1],az=a[2]-p[2],bx=b[0]-p[0],by=b[1]-p[1],bz=b[2]-p[2];
  const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
  const mag=Math.hypot(nx,ny,nz);
  return {p,n:[nx/mag,ny/mag,nz/mag]};
}
export function environment(nx,ny,nz){
  // Broad studio softboxes and a narrow edge reflection define polished metal.
  const reflection = (cx,cy,cz,w) => Math.exp(-w*((nx-cx)**2+(ny-cy)**2+(nz-cz)**2));
  const light = .13+.14*Math.max(ny,0)+.95*reflection(-.48,.65,.59,3.3)+.72*reflection(.89,-.18,.41,8)+.38*reflection(-.1,-.92,.38,12);
  return Math.min(light,1);
}
