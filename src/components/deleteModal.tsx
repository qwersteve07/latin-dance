import { Button, Group, Modal } from "@mantine/core"
import { CancelButton } from "@/components/dialog/DialogFrame";

const DeleteEventModal = ({ opened, onClose, onDelete }: { opened: boolean, onClose: () => void, onDelete: () => void }) => {

    return (
        <Modal
            zIndex={1000}
            opened={opened}
            onClose={onClose}
            title={<b>移除活動</b>}
            centered
        >
            確定移除此活動？
            <Group mt="xl" justify="space-between">
                <CancelButton onClick={onClose} />
                <Button size="md" radius="md" onClick={onDelete}>確定</Button>
            </Group>
        </Modal>
    )
}

export default DeleteEventModal