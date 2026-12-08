import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const APPROVAL_ACTIONS = ['submit', 'withdraw', 'approve', 'return', 'publish', 'archive', 'reopen'] as const;
export type ApprovalActionName = (typeof APPROVAL_ACTIONS)[number];

export class ApprovalDecisionDto {
  @IsIn(APPROVAL_ACTIONS)
  action: ApprovalActionName;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comment?: string;
}
