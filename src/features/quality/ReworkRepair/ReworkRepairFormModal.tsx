import type { FormInstance } from 'antd'
import type {
  QualityReworkRepairFormFields,
  WorkflowStageConfig,
  WorkflowStageKey,
} from './reworkRepairFormUtils'

import type { ProjectNoSelectOption } from '@/features/production-order/projectNoSelect'
import { Form, Modal } from 'antd'
import FormErrorAlert from '@/ui/FormErrorAlert'
import {
  ProductionFields,
  QualityFields,
  TechnicalFields,
  WorkshopFields,
} from './ReworkRepairStageFields'

export interface ReworkRepairFormModalProps {
  form: FormInstance<QualityReworkRepairFormFields>
  formError?: unknown
  open: boolean
  isEdit: boolean
  isSubmitting: boolean
  viewerDenied: boolean
  processingStage: WorkflowStageConfig
  processingStageKey: WorkflowStageKey
  isFetchingDocumentNo: boolean
  isLoadingOrderOptions: boolean
  projectNoOptions: ProjectNoSelectOption[]
  onProjectNoChange: (projectNo: string) => void
  onProjectNoSearch?: (keyword: string) => void
  onFinish: () => void | Promise<void>
  onCancel: () => void
}

export default function ReworkRepairFormModal({
  form,
  formError,
  open,
  isEdit,
  isSubmitting,
  viewerDenied,
  processingStage,
  processingStageKey,
  isFetchingDocumentNo,
  isLoadingOrderOptions,
  projectNoOptions,
  onProjectNoChange,
  onProjectNoSearch,
  onFinish,
  onCancel,
}: ReworkRepairFormModalProps) {
  return (
    <Modal
      title={isEdit ? processingStage.modalTitle : '新建返工返修记录'}
      open={open}
      width={960}
      destroyOnHidden
      okText={isEdit ? processingStage.okText : '保存车间发起'}
      cancelText="取消"
      confirmLoading={isSubmitting}
      onOk={() => form.submit()}
      onCancel={onCancel}
      okButtonProps={{ disabled: viewerDenied }}
    >
      <div className="space-y-4">
        <FormErrorAlert error={formError} />
        <Form
          form={form}
          layout="vertical"
          onFinish={onFinish}
          disabled={isSubmitting || viewerDenied}
        >
          {processingStageKey === 'production'
            ? (
                <ProductionFields />
              )
            : processingStageKey === 'technical'
              ? (
                  <TechnicalFields />
                )
              : processingStageKey === 'quality'
                ? (
                    <QualityFields />
                  )
                : processingStageKey === 'completed'
                  ? (
                      <>
                        <WorkshopFields
                          isFetchingDocumentNo={isFetchingDocumentNo}
                          isLoadingOrderOptions={isLoadingOrderOptions}
                          projectNoOptions={projectNoOptions}
                          onProjectNoChange={onProjectNoChange}
                          onProjectNoSearch={onProjectNoSearch}
                        />
                        <ProductionFields />
                        <TechnicalFields />
                        <QualityFields />
                      </>
                    )
                  : (
                      <WorkshopFields
                        isFetchingDocumentNo={isFetchingDocumentNo}
                        isLoadingOrderOptions={isLoadingOrderOptions}
                        projectNoOptions={projectNoOptions}
                        onProjectNoChange={onProjectNoChange}
                        onProjectNoSearch={onProjectNoSearch}
                      />
                    )}
        </Form>
      </div>
    </Modal>
  )
}
