import { ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsInt, Min } from 'class-validator';

/** The complete list of ids in their new order (first = shown first). */
export class ReorderDto {
  @IsArray({ message: 'Envie a lista de itens na nova ordem.' })
  @ArrayNotEmpty({ message: 'Envie a lista de itens na nova ordem.' })
  @ArrayMaxSize(5000, { message: 'Lista grande demais.' })
  @ArrayUnique({ message: 'A lista tem itens repetidos.' })
  @IsInt({ each: true, message: 'Item inválido na lista.' })
  @Min(1, { each: true, message: 'Item inválido na lista.' })
  ids!: number[];
}
