#include <stdlib.h>
#include <string.h>
#include <math.h>
// Mark triangles visible in a view (z-buffer with ids). mvp: 7 row-major 4x4.
void view(const float*V,const int*T,const int*P,int nt,const float*M,int W,int H,int skipDual,unsigned char*seen,float*Z,int*I){
  for(int i=0;i<W*H;i++){Z[i]=1e30f;I[i]=-1;}
  for(int t=0;t<nt;t++){
    int p=P[t]; if(skipDual&&p>=4)continue;
    const float*m=M+16*p; float c[4][4];int n=0; float q[3][4];
    for(int k=0;k<3;k++){const float*v=V+3*T[3*t+k];for(int r=0;r<4;r++)q[k][r]=m[4*r]*v[0]+m[4*r+1]*v[1]+m[4*r+2]*v[2]+m[4*r+3];}
    const float nr=20;
    for(int k=0;k<3;k++){float*a=q[k],*b=q[(k+1)%3];
      if(a[3]>=nr){memcpy(c[n++],a,16);}
      if((a[3]>=nr)!=(b[3]>=nr)){float s=(nr-a[3])/(b[3]-a[3]);for(int r=0;r<4;r++)c[n][r]=a[r]+(b[r]-a[r])*s;n++;}}
    for(int k=1;k+1<n;k++){
      float*w[3]={c[0],c[k],c[k+1]};float x[3],y[3],z[3];
      for(int j=0;j<3;j++){z[j]=1/w[j][3];x[j]=(w[j][0]*z[j]*.5f+.5f)*W;y[j]=(.5f-w[j][1]*z[j]*.5f)*H;}
      float A=(x[1]-x[0])*(y[2]-y[0])-(x[2]-x[0])*(y[1]-y[0]);if(fabsf(A)<1e-9f)continue;
      int x0=fmaxf(0,floorf(fminf(x[0],fminf(x[1],x[2]))-.5f)),x1=fminf(W-1,ceilf(fmaxf(x[0],fmaxf(x[1],x[2]))));
      int y0=fmaxf(0,floorf(fminf(y[0],fminf(y[1],y[2]))-.5f)),y1=fminf(H-1,ceilf(fmaxf(y[0],fmaxf(y[1],y[2]))));
      for(int j=y0;j<=y1;j++)for(int i=x0;i<=x1;i++){
        float X=i+.5f,Y=j+.5f;
        float b1=((X-x[0])*(y[2]-y[0])-(x[2]-x[0])*(Y-y[0]))/A,b2=((x[1]-x[0])*(Y-y[0])-(X-x[0])*(y[1]-y[0]))/A,b0=1-b1-b2;
        if(b0<0||b1<0||b2<0)continue;
        float d=1/(b0*z[0]+b1*z[1]+b2*z[2]);int o=j*W+i;if(d<Z[o]){Z[o]=d;I[o]=t;}
      }}
  }
  for(int i=0;i<W*H;i++)if(I[i]>=0)seen[I[i]]=1;
}
