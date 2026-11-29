import {apiRequest} from './authApi';
export type MemberRow={memberId:string;userId:string;email:string;displayName:string;status:'ACTIVE'|'DISABLED';registeredAt:string;lastLoginAt:string;membershipTier:string};
export type MemberPage={items:MemberRow[];page:number;size:number;totalElements:number;totalPages:number};
export async function registerMember(input:{displayName:string;email:string;password:string}){return apiRequest<{data:{email:string;displayName:string}}>('/api/v1/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)},false)}
export async function requestPasswordReset(email:string){return apiRequest<{data:{message:string}}>('/api/v1/auth/password-reset/request',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email})},false)}
export async function confirmPasswordReset(token:string,newPassword:string){return apiRequest<void>('/api/v1/auth/password-reset/confirm',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,newPassword})},false)}
export async function listMembers(page:number,size:number,query:string,status:string){const params=new URLSearchParams({page:String(page),size:String(size)});if(query)params.set('query',query);if(status)params.set('status',status);return apiRequest<{data:MemberPage}>(`/api/v1/admin/members?${params}`)}
export async function updateMemberStatus(id:string,status:'ACTIVE'|'DISABLED'){return apiRequest(`/api/v1/admin/members/${id}/status`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status})})}

export async function getMemberDetail(id:string){return apiRequest<{data:MemberRow & {birthDate:string|null;gender:string|null;orderCount:number;totalSpending:number;lastOrderAt:string|null}}>(`/api/v1/admin/members/${id}`)}
