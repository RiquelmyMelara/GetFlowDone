import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';

export class ChatMessageDto {
  @IsIn(['user', 'assistant'])
  role: 'user' | 'assistant';

  @IsString()
  @MaxLength(10_000)
  content: string;
}

export class ChatDto {
  @IsString()
  @IsNotEmpty({ message: 'Message is required' })
  @MaxLength(10_000)
  message: string;

  /** Prior turns, oldest first. Bounded so a client can't blow up the context. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ChatMessageDto)
  history?: ChatMessageDto[];
}
