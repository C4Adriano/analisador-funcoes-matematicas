import { INPUT_FAILED } from "../Base/consts.ts"
import { tr } from "../Lang/i18n.ts"
import { subscript } from "../Lang/writing.ts"
import type { AlgebraIO } from "../Math/algebra.ts"
import { input, isActionConfirmed, notify } from "./display.ts"
import { resolveFunction } from "./ui.ts"

async function askPoints<Count extends 1 | 2 | 3>(count: Count): Promise<PointPairReturn<Count>> {
    const pairs: Point[] = []

    for (let index = 1; index <= count; index++) {
        const x = await input(`x${subscript(index)} = `, { type: "number", placeholder: String(index) }),
            y = await input(`y${subscript(index)} = `, { type: "number", placeholder: String(index) })

        pairs.push({ x: x === INPUT_FAILED ? 0 : x, y: y === INPUT_FAILED ? 0 : y })
    }

    return pairs as PointPairReturn<Count>
}

type KindText<K extends Kind> = Translated<`algebra.kind.${K}`>

type InvalidText<E extends Invalid, R extends Kind | null = E["right"]> = R extends null
    ? TranslatedWith<"algebra.incompatibleFunction", { name: E["operator"]; kind: KindText<E["left"]> }>
    : R extends Kind
      ? TranslatedWith<"algebra.incompatible", { operator: E["operator"]; left: KindText<E["left"]>; right: KindText<R> }>
      : never

type ExpressionErrorText<E extends ExpressionError> = E extends { kind: "notReal"; actual: infer A extends Kind }
    ? TranslatedWith<"algebra.notReal", { kind: KindText<A> }>
    : E extends Invalid
      ? ("divZero" extends E["reason"] ? Translated<"algebra.divZero"> : never) | ("incompatible" extends E["reason"] ? InvalidText<E> : never)
      : never

export function describeExpressionError<const E extends ExpressionError>(error: E): ExpressionErrorText<E>
export function describeExpressionError(error: ExpressionError): string {
    if (error.kind === "notReal") return tr("algebra.notReal", { kind: tr(`algebra.kind.${error.actual}`) })
    if (error.reason === "divZero") return tr("algebra.divZero")
    return error.right == null ? tr("algebra.incompatibleFunction", { name: error.operator, kind: tr(`algebra.kind.${error.left}`) }) : tr("algebra.incompatible", { operator: error.operator, left: tr(`algebra.kind.${error.left}`), right: tr(`algebra.kind.${error.right}`) })
}

export const algebraIO: AlgebraIO = {
    askExpression: async (name, placeholder) => input(`${name} = `, { explanation: tr("algebra.variableAsk", { name }), placeholder }),
    askPoints,
    showFunction: async (coefs, kind) => resolveFunction(coefs, kind),
    notifyInvalidValues: async () => notify(tr("errors.error002"), { explanation: tr("errors.reason", { reason: tr("algebra.invalidValues") }), type: "error" }),
    confirmChangeValues: async () => isActionConfirmed(tr("algebra.changeValues"), { explanation: tr("algebra.changeValuesExp") }),
    expressionError: async error => notify(tr("errors.error002"), { explanation: tr("errors.reason", { reason: describeExpressionError(error) }), type: "error" }),
}
