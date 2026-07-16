import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    inputText: { type: String, required: true },
    operationType: {
      type: String,
      required: true,
      enum: ['uppercase', 'lowercase', 'reverse', 'wordcount'],
    },
    status: {
      type: String,
      required: true,
      enum: ['Pending', 'Running', 'Success', 'Failed'],
      default: 'Pending',
    },
    result: { type: String, default: null },
    logs: [{ type: String }],
    errorReason: { type: String, default: null },
  },
  {
    timestamps: true,
  }
);

const Task = mongoose.model('Task', taskSchema);
export default Task;
